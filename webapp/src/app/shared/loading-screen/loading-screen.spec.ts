import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../testing/transloco-testing';
import { LoadingScreen } from './loading-screen';

const paper = vi.hoisted(() => ({
  shaderMount: vi.fn(function ShaderMount() {
    return undefined;
  }),
  heatmapFragmentShader: 'heatmap-source',
}));

vi.mock('@paper-design/shaders', () => ({
  ShaderMount: paper.shaderMount,
  heatmapFragmentShader: paper.heatmapFragmentShader,
  defaultObjectSizing: {
    fit: 'contain',
    rotation: 0,
    originX: 0.5,
    originY: 0.5,
    offsetX: 0,
    offsetY: 0,
    worldWidth: 0,
    worldHeight: 0,
  },
  ShaderFitOptions: { contain: 1 },
  getShaderColorFromString: () => [0, 0, 0, 1],
}));

const PICTURE_SIDE = 640;
const SCREEN_WIDTH = 1280;
const SCREEN_HEIGHT = 720;
const LOGO_SCALE = (128 * 1.75) / (0.2 * SCREEN_HEIGHT);
const LABEL = 'Loading your news feed';

class FakeImage {
  static instances: FakeImage[] = [];
  src = '';
  naturalWidth = PICTURE_SIDE;
  naturalHeight = PICTURE_SIDE;
  finishDecode: () => void = () => undefined;
  failDecode: (error: Error) => void = () => undefined;
  private readonly decoded = new Promise<void>((resolve, reject) => {
    this.finishDecode = resolve;
    this.failDecode = reject;
  });

  constructor() {
    FakeImage.instances.push(this);
  }

  decode(): Promise<void> {
    return this.decoded;
  }
}

describe('LoadingScreen', () => {
  beforeEach(() => {
    FakeImage.instances = [];
    paper.shaderMount.mockClear();
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(SCREEN_WIDTH);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(SCREEN_HEIGHT);
    TestBed.configureTestingModule({ imports: [translocoTesting] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function createScreen() {
    const fixture = TestBed.createComponent(LoadingScreen);
    await fixture.whenStable();
    await vi.waitFor(() => expect(FakeImage.instances).toHaveLength(1));
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, element, image: FakeImage.instances[0] };
  }

  async function settleLoading(): Promise<void> {
    await vi.dynamicImportSettled();
    await new Promise((resolve) => setTimeout(resolve));
  }

  it('shows the text at once and hides itself from the screen reader', async () => {
    const fixture = TestBed.createComponent(LoadingScreen);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.label')?.textContent).toBe(LABEL);
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });

  it('marks the heatmap ready after the shader mounts', async () => {
    const { element, image } = await createScreen();
    image.finishDecode();
    await vi.waitFor(() => expect(element.querySelector('.shader')?.classList).toContain('ready'));

    expect(image.src).toBe('logo-heat.png');
    expect(paper.shaderMount).toHaveBeenCalledTimes(1);
    const [target, source, uniforms] = paper.shaderMount.mock.calls[0] as unknown[];
    expect(target).toBe(element.querySelector('.shader'));
    expect(source).toBe(paper.heatmapFragmentShader);
    expect(uniforms).toEqual(
      expect.objectContaining({
        u_image: image,
        u_colorsCount: 4,
        u_scale: expect.closeTo(LOGO_SCALE, 5),
      }),
    );
  });

  it('keeps the text and shows no heatmap when the shader cannot start', async () => {
    paper.shaderMount.mockImplementationOnce(function ShaderMount() {
      throw new Error('no WebGL');
    });
    const { element, image } = await createScreen();
    image.finishDecode();
    await vi.waitFor(() => expect(paper.shaderMount).toHaveBeenCalledTimes(1));
    await settleLoading();

    expect(element.querySelector('.shader')?.classList).not.toContain('ready');
    expect(element.querySelector('.label')?.textContent).toBe(LABEL);
  });

  it('keeps the text and mounts no shader when the picture does not load', async () => {
    const { element, image } = await createScreen();
    image.failDecode(new Error('no picture'));
    await settleLoading();

    expect(paper.shaderMount).not.toHaveBeenCalled();
    expect(element.querySelector('.shader')?.classList).not.toContain('ready');
    expect(element.querySelector('.label')?.textContent).toBe(LABEL);
  });

  it('mounts no shader when the screen has no size', async () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(0);
    const { element, image } = await createScreen();
    image.finishDecode();
    await settleLoading();

    expect(paper.shaderMount).not.toHaveBeenCalled();
    expect(element.querySelector('.shader')?.classList).not.toContain('ready');
  });

  it('mounts no shader when the screen is gone before the picture is ready', async () => {
    const { fixture, element, image } = await createScreen();
    fixture.destroy();
    element.remove();
    image.finishDecode();
    await settleLoading();

    expect(paper.shaderMount).not.toHaveBeenCalled();
  });
});
