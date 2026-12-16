import { centredView, clampView, coverScale, cropPlan, MAX_ZOOM, minZoom, zoomAt } from './imageCrop';

const banner = { width: 800, height: 300 }; // frame on screen, 8:3
const out = { width: 1600, height: 600 };
const photo = { width: 4000, height: 3000 }; // 4:3 camera photo

describe('image crop maths', () => {
  it('starts with the picture covering the frame, centred', () => {
    const v = centredView(photo, banner);
    const s = coverScale(photo, banner); // 0.2: width decides
    expect(s).toBeCloseTo(0.2);
    expect(v).toEqual({ zoom: 1, x: 0, y: (300 - 3000 * s) / 2 });
  });

  it('never leaves a gap in a banner: panning and zooming out are clamped', () => {
    const v = clampView({ zoom: 0.5, x: 100, y: 100 }, photo, banner, false);
    expect(v.zoom).toBe(1);
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
    const far = clampView({ zoom: 1, x: -5000, y: -5000 }, photo, banner, false);
    expect(far.x).toBe(800 - 4000 * 0.2);
    expect(far.y).toBe(300 - 3000 * 0.2);
    expect(clampView({ zoom: 99, x: 0, y: 0 }, photo, banner, false).zoom).toBe(MAX_ZOOM);
  });

  it('lets a logo zoom out until the whole picture fits, staying inside the frame', () => {
    const square = { width: 300, height: 300 };
    const wideLogo = { width: 1200, height: 400 };
    const z = minZoom(wideLogo, square, true);
    expect(z).toBeCloseTo(1 / 3); // contain scale 0.25 vs cover scale 0.75
    const v = clampView({ zoom: 0.1, x: -50, y: 500 }, wideLogo, square, true);
    expect(v.zoom).toBeCloseTo(1 / 3);
    expect(v.x).toBeCloseTo(0); // exactly as wide as the frame
    expect(v.y).toBeCloseTo(300 - 400 * 0.25); // pushed back inside the frame
  });

  it('zooms around the given point', () => {
    const v = centredView(photo, banner);
    const z = zoomAt(v, 2, { x: 400, y: 150 }, photo, banner, false);
    expect(z.zoom).toBe(2);
    // the image point under the frame centre stays under it
    const before = { x: (400 - v.x) / (0.2 * v.zoom), y: (150 - v.y) / (0.2 * v.zoom) };
    const after = { x: (400 - z.x) / (0.2 * z.zoom), y: (150 - z.y) / (0.2 * z.zoom) };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('maps the frame to the output: a covering crop fills the whole output', () => {
    const v = centredView(photo, banner);
    const { source, dest } = cropPlan(v, photo, banner, out);
    expect(source.sx).toBeCloseTo(0);
    expect(source.sw).toBeCloseTo(4000);
    expect(source.sh).toBeCloseTo(1500); // 8:3 slice of the 4:3 photo
    expect(source.sy).toBeCloseTo(750); // centred vertically
    expect(dest).toEqual({ dx: 0, dy: 0, dw: 1600, dh: 600 });
  });

  it('leaves the uncovered part of a zoomed-out logo empty', () => {
    const square = { width: 300, height: 300 };
    const wideLogo = { width: 1200, height: 400 };
    const v = clampView({ zoom: 0, x: 0, y: 100 }, wideLogo, square, true);
    const { source, dest } = cropPlan(v, wideLogo, square, { width: 512, height: 512 });
    expect(source).toEqual({ sx: 0, sy: 0, sw: 1200, sh: 400 });
    expect(dest.dx).toBeCloseTo(0);
    expect(dest.dy).toBeCloseTo(100 * (512 / 300));
    expect(dest.dw).toBeCloseTo(512);
    expect(dest.dh).toBeCloseTo(100 * (512 / 300));
  });
});
