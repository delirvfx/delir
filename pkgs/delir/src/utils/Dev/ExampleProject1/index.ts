import type { Delir } from '@delirvfx/core2'
import type { CompositionId } from '@delirvfx/core2/document'

const videoUrl = new URL('./big_buck_bunny.mp4', import.meta.url)
const audioUrl = new URL('./Dawn.mp3', import.meta.url)
const imageUrl = new URL('./image.png', import.meta.url)

// The bundler replaces them with URLs relative to the page, which workers can't resolve
const toAbsolute = (url: URL) => new URL(url.href, location.href).href

const FRAMERATE = 30
const DURATION_FRAMES = FRAMERATE * 10

/** Replace the project with the example, and return its composition */
export const loadExampleProject = (delir: Delir): CompositionId => {
  const { assets, compositions, layers, clips, effects, keyframes, expressions } = delir.commands
  delir.load()

  const videoId = assets.add({ name: 'BigBuckBunny', fileType: 'mp4', path: toAbsolute(videoUrl) })
  const audioId = assets.add({ name: 'Audio', fileType: 'mp3', path: toAbsolute(audioUrl) })
  const imageId = assets.add({ name: 'Image', fileType: 'png', path: toAbsolute(imageUrl) })

  const compositionId = compositions.add({
    name: 'Master Composition',
    width: 1280,
    height: 720,
    framerate: FRAMERATE,
    durationFrames: DURATION_FRAMES,
    audioChannels: 2,
    samplingRate: 48000,
    backgroundColor: { type: 'rgb', r: 0, g: 188, b: 255 },
  })

  // From the front to the back
  const [adjustmentLayerId, textLayerId, audioLayerId, sketchLayerId, videoLayerId, solidLayerId] = [
    'Audio',
    '🔥 FIRE 🔥',
    'NYAN = ^ . ^ = CAT',
    'GENERATIVE',
    'VERY CUTE 🐰-CHAN',
    'SOLID',
  ].map((name) => layers.add({ compositionId, name, at: 'last' }))

  const adjustmentClipId = clips.add({
    layerId: adjustmentLayerId,
    renderer: 'adjustment',
    placedFrame: 30,
    durationFrames: 30,
  })
  effects.add(adjustmentClipId, { processor: '@delirvfx/posteffect-the-world' })

  const textClipId = clips.add({
    layerId: textLayerId,
    renderer: 'text',
    placedFrame: 0,
    durationFrames: DURATION_FRAMES,
    params: { text: 'test', color: { type: 'rgba', r: 0, g: 0, b: 0, a: 1 } },
  })
  expressions.set('clips', textClipId, 'text', {
    language: 'typescript',
    code: '`time:${thisComp.time}\\nframe:${thisComp.frame}`',
  })

  const audioClipId = clips.add({
    layerId: audioLayerId,
    renderer: 'audio',
    placedFrame: 15,
    durationFrames: DURATION_FRAMES,
    params: { source: { type: 'asset', assetId: audioId }, startTime: 33, volume: 60 },
  })
  keyframes.set({ ownerId: audioClipId, paramName: 'volume', frameOnClip: 120 }, { value: 60 })

  const sketchClipId = clips.add({
    layerId: sketchLayerId,
    renderer: 'p5js',
    placedFrame: 0,
    durationFrames: DURATION_FRAMES,
    params: { sketch: { type: 'expression', language: 'javascript', code: createSketch(imageId) } },
  })
  effects.add(sketchClipId, {
    processor: '@delirvfx/posteffect-chromakey',
    params: { keyColor: { type: 'rgb', r: 255, g: 255, b: 255 } },
  })
  const colorId = effects.add(sketchClipId, {
    processor: '@delirvfx/posteffect-color-slider',
    referenceName: 'Color',
    // `fill` of p5.js takes alpha from 0 to 255
    params: { value: { type: 'rgba', r: 0, g: 0, b: 0, a: 255 } },
  })
  keyframes.set(
    { ownerId: colorId, paramName: 'value', frameOnClip: 150 },
    { value: { type: 'rgba', r: 255, g: 255, b: 255, a: 255 } },
  )

  const videoClipId = clips.add({
    layerId: videoLayerId,
    renderer: 'video',
    placedFrame: 0,
    durationFrames: DURATION_FRAMES,
    params: { source: { type: 'asset', assetId: videoId } },
  })
  const x = { ownerId: videoClipId, paramName: 'x' }
  keyframes.set({ ...x, frameOnClip: 0 }, { value: 0, curve: { type: 'bezier', points: [1, 0, 1, 1] } })
  keyframes.set({ ...x, frameOnClip: 300 }, { value: 300 })

  clips.add({
    layerId: solidLayerId,
    renderer: 'solid',
    placedFrame: 100,
    durationFrames: 120,
    params: { color: { type: 'rgb', r: 100, g: 100, b: 100 } },
  })

  delir.history.clear()
  return compositionId
}

const createSketch = (imageId: string) => `
// Link: https://p5js.org/examples/simulate-snowflakes.html
let snowflakes = []; // array to hold snowflake objects
let img

function setup() {
    // createCanvas(400, 600);
    // fill(240);
    noStroke();
    img = loadImage('delir:${imageId}')
}

function draw() {
    // background('brown');
    clear();
    image(img, 0, 0, img.width / 6, img.height / 6);
    let t = frameCount / 60; // update time

    // create a random number of snowflakes each frame
    for (var i = 0; i < random(5); i++) {
        snowflakes.push(new snowflake()); // append snowflake object
    }

    let color = thisClip.effect('Color').params.value
    fill(color.r, color.g, color.b, color.a)

    // loop through snowflakes with a for..of loop
    for (let flake of snowflakes) {
        flake.update(t); // update snowflake position
        flake.display(); // draw snowflake
    }
}

// snowflake class
function snowflake() {
    // initialize coordinates
    this.posX = 0;
    this.posY = random(-50, 0);
    this.initialangle = random(0, 2 * PI);
    this.size = random(2, 5);

    // radius of snowflake spiral
    // chosen so the snowflakes are uniformly spread out in area
    this.radius = sqrt(random(pow(width / 2, 2)));

    this.update = function(time) {
        // x position follows a circle
        let w = 0.6; // angular speed
        let angle = w * time + this.initialangle;
        this.posX = width / 2 + this.radius * sin(angle);

        // different size snowflakes fall at slightly different y speeds
        this.posY += pow(this.size, 0.5);

        // delete snowflake if past end of screen
        if (this.posY > height) {
            let index = snowflakes.indexOf(this);
            snowflakes.splice(index, 1);
        }
    };

    this.display = function() {
        ellipse(this.posX, this.posY, this.size);
    };
}
`
