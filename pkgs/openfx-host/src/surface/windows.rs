use windows::Win32::Foundation::{CloseHandle, DUPLICATE_CLOSE_SOURCE, DUPLICATE_HANDLE_OPTIONS, DUPLICATE_SAME_ACCESS, DuplicateHandle, HANDLE, HMODULE};
use windows::Win32::Graphics::Direct3D::D3D_DRIVER_TYPE_HARDWARE;
use windows::Win32::Graphics::Direct3D11::{
    D3D11_BIND_RENDER_TARGET, D3D11_BIND_SHADER_RESOURCE, D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_QUERY_DESC, D3D11_QUERY_EVENT, D3D11_RESOURCE_MISC_SHARED,
    D3D11_RESOURCE_MISC_SHARED_NTHANDLE, D3D11_SDK_VERSION, D3D11_TEXTURE2D_DESC, D3D11_USAGE_DEFAULT, D3D11CreateDevice, ID3D11Device, ID3D11DeviceContext,
    ID3D11Query, ID3D11Texture2D,
};
use windows::Win32::Graphics::Dxgi::Common::{DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC};
use windows::Win32::Graphics::Dxgi::{DXGI_SHARED_RESOURCE_READ, DXGI_SHARED_RESOURCE_WRITE, IDXGIResource1};
use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcess, PROCESS_DUP_HANDLE};
use windows::core::{Interface, PCWSTR};

use super::SurfaceReference;
use crate::picture::Padded;

/// A texture of Direct3D 11
pub struct Surface {
    context: ID3D11DeviceContext,
    texture: ID3D11Texture2D,
    /// Tells when the GPU has finished to write
    written: ID3D11Query,
    app: HANDLE,
    /// Valid only in the process of the app
    handle_in_app: HANDLE,
    size: [u32; 2],
    bytes: Vec<u8>,
}

impl Surface {
    pub fn new(size: [u32; 2], app_pid: u32) -> Result<Surface, String> {
        create(size, app_pid).map_err(|e| format!("Failed to create a surface of {}x{}: {e}", size[0], size[1]))
    }

    pub fn size(&self) -> [u32; 2] {
        self.size
    }

    pub fn reference(&self) -> SurfaceReference {
        SurfaceReference::NtHandle { handle: (self.handle_in_app.0 as usize).to_string() }
    }

    pub fn draw(&mut self, picture: &Padded) -> Result<(), String> {
        let row_bytes = self.size[0] as usize * 4;
        self.bytes.resize(row_bytes * self.size[1] as usize, 0);
        picture.write_bgra(&mut self.bytes, row_bytes);
        // SAFETY: the bytes have the size of the texture
        unsafe {
            self.context.UpdateSubresource(&self.texture, 0, None, self.bytes.as_ptr().cast(), row_bytes as u32, 0);
            // The app reads by another device, which doesn't wait for the commands of this one
            self.context.End(&self.written);
            self.context.Flush();
            let mut is_done = windows::core::BOOL(0);
            while !is_done.as_bool() {
                self.context.GetData(&self.written, Some((&raw mut is_done).cast()), size_of_val(&is_done) as u32, 0).map_err(|e| e.to_string())?;
                std::thread::yield_now();
            }
        }
        Ok(())
    }
}

fn create(size: [u32; 2], app_pid: u32) -> windows::core::Result<Surface> {
    // SAFETY: the pointers are valid during the calls, and the results are checked before they are used
    unsafe {
        let (mut device, mut context): (Option<ID3D11Device>, Option<ID3D11DeviceContext>) = (None, None);
        D3D11CreateDevice(
            None,
            D3D_DRIVER_TYPE_HARDWARE,
            HMODULE::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,
            None,
            D3D11_SDK_VERSION,
            Some(&mut device),
            None,
            Some(&mut context),
        )?;
        let missing = || windows::core::Error::from(windows::Win32::Foundation::E_POINTER);
        let (device, context) = (device.ok_or_else(missing)?, context.ok_or_else(missing)?);

        let description = D3D11_TEXTURE2D_DESC {
            Width: size[0],
            Height: size[1],
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: D3D11_USAGE_DEFAULT,
            BindFlags: (D3D11_BIND_SHADER_RESOURCE.0 | D3D11_BIND_RENDER_TARGET.0) as u32,
            CPUAccessFlags: 0,
            // Electron accepts only NT handles without a mutex
            MiscFlags: (D3D11_RESOURCE_MISC_SHARED.0 | D3D11_RESOURCE_MISC_SHARED_NTHANDLE.0) as u32,
        };
        let mut texture = None;
        device.CreateTexture2D(&description, None, Some(&mut texture))?;
        let texture = texture.ok_or_else(missing)?;
        let mut written = None;
        device.CreateQuery(&D3D11_QUERY_DESC { Query: D3D11_QUERY_EVENT, MiscFlags: 0 }, Some(&mut written))?;
        let written = written.ok_or_else(missing)?;

        let access = DXGI_SHARED_RESOURCE_READ.0 | DXGI_SHARED_RESOURCE_WRITE.0;
        let handle = texture.cast::<IDXGIResource1>()?.CreateSharedHandle(None, access, PCWSTR::null())?;
        let duplicated = duplicate_to(app_pid, handle);
        let _ = CloseHandle(handle);
        let (app, handle_in_app) = duplicated?;
        Ok(Surface { context, texture, written, app, handle_in_app, size, bytes: vec![] })
    }
}

/// Handles are valid only in the process that has them, so give one to the app.
unsafe fn duplicate_to(app_pid: u32, handle: HANDLE) -> windows::core::Result<(HANDLE, HANDLE)> {
    unsafe {
        let app = OpenProcess(PROCESS_DUP_HANDLE, false, app_pid)?;
        let mut handle_in_app = HANDLE::default();
        if let Err(e) = DuplicateHandle(GetCurrentProcess(), handle, app, &mut handle_in_app, 0, false, DUPLICATE_SAME_ACCESS) {
            let _ = CloseHandle(app);
            return Err(e);
        }
        Ok((app, handle_in_app))
    }
}

impl Drop for Surface {
    fn drop(&mut self) {
        // SAFETY: both handles were created with this, and the app doesn't close its one
        unsafe {
            let _ = DuplicateHandle(
                self.app,
                self.handle_in_app,
                HANDLE::default(),
                std::ptr::null_mut(),
                0,
                false,
                DUPLICATE_HANDLE_OPTIONS(DUPLICATE_CLOSE_SOURCE.0),
            );
            let _ = CloseHandle(self.app);
        }
    }
}
