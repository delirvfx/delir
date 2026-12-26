//! Pictures as plugins handle them, which are premultiplied RGBA in floating point.

use serde::Deserialize;

/// Number of threads that convert a picture. More are not faster, because the memory gets busy.
pub const THREADS: usize = 6;

/// Pictures are never larger than this, so that a broken request doesn't use up the memory.
const MAX_PIXELS: usize = 1 << 28;

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ChannelOrder {
    Rgba,
    Bgra,
}

/// Convert between RGBA and the given order, which is the same in both directions.
pub fn reorder([a, b, c, d]: [u8; 4], order: ChannelOrder) -> [u8; 4] {
    match order {
        ChannelOrder::Rgba => [a, b, c, d],
        ChannelOrder::Bgra => [c, b, a, d],
    }
}

/// A picture surrounded with transparent pixels
pub struct Padded {
    /// Without the padding
    pub size: [u32; 2],
    pub padding: u32,
    /// With the padding
    pub pixels: Vec<[f32; 4]>,
}

impl Padded {
    /// Create from pixels that have 8 bits for each channel.
    pub fn from_bytes(bytes: &[u8], size: [u32; 2], padding: u32, order: ChannelOrder) -> Result<Padded, String> {
        let [width, height] = size.map(|length| length as usize);
        let padded_width = width + padding as usize * 2;
        let length = padded_width.checked_mul(height + padding as usize * 2).filter(|length| *length <= MAX_PIXELS);
        if width * height == 0 || bytes.len() != width * height * 4 {
            return Err(format!("{} bytes were given for a picture of {width}x{height}", bytes.len()));
        }
        let mut pixels = vec![[0.0; 4]; length.ok_or("The picture is too large")?];

        let padding = padding as usize;
        let rows = height.div_ceil(THREADS);
        let inner = &mut pixels[padding * padded_width..(padding + height) * padded_width];
        std::thread::scope(|scope| {
            for (from, to) in bytes.chunks(rows * width * 4).zip(inner.chunks_mut(rows * padded_width)) {
                scope.spawn(move || {
                    for (from, to) in from.chunks_exact(width * 4).zip(to.chunks_exact_mut(padded_width)) {
                        for (from, to) in from.as_chunks::<4>().0.iter().zip(&mut to[padding..]) {
                            *to = reorder(*from, order).map(|value| f32::from(value) / 255.0);
                        }
                    }
                });
            }
        });
        Ok(Padded { size, padding: padding as u32, pixels })
    }

    /// Pixels of a row without the padding
    pub fn row(&self, y: usize) -> &[[f32; 4]] {
        let (width, padding) = (self.size[0] as usize, self.padding as usize);
        let start = (y + padding) * (width + padding * 2) + padding;
        &self.pixels[start..start + width]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn surrounds_with_transparent_pixels() {
        let bytes: Vec<u8> = (0..2 * 3 * 4).collect();
        let picture = Padded::from_bytes(&bytes, [2, 3], 4, ChannelOrder::Bgra).unwrap();
        assert_eq!(picture.pixels.len(), 10 * 11);
        assert_eq!(picture.pixels.iter().filter(|pixel| **pixel == [0.0; 4]).count(), 10 * 11 - 6);
        assert_eq!(picture.row(1)[0], [10, 9, 8, 11].map(|value: u8| f32::from(value) / 255.0));
    }

    #[test]
    fn rejects_wrong_sizes() {
        assert!(Padded::from_bytes(&[0; 4], [2, 1], 0, ChannelOrder::Rgba).is_err());
        assert!(Padded::from_bytes(&[], [0, 1], 0, ChannelOrder::Rgba).is_err());
    }
}
