import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { translateSignal } from '@jsverse/transloco';

const LOGO_SIZE_PX = 128;
/** The texture is made by scripts/generate-logo-heat.mjs. These two numbers must match that script. The logo takes this part of the picture, and the empty rest gives the glow room to grow. */
const LOGO_PART = 1 / 5;
const PADDING_PART = 0.75;
const TEXTURE_URL = 'logo-heat.png';
const HEAT_COLORS = ['--color-heat-1', '--color-heat-2', '--color-heat-3', '--color-heat-4'];

/** Gives the shader scale that draws the logo at LOGO_SIZE_PX, on a canvas that fills the screen. */
function pictureScale(target: HTMLElement): number {
  const pictureParts = 1 + PADDING_PART;
  const pictureSide = Math.min(target.clientWidth, target.clientHeight);
  return (LOGO_SIZE_PX * pictureParts) / (LOGO_PART * pictureSide);
}

/** Gives the color of a theme token as an rgb text, because the shader cannot read a CSS variable. */
function tokenColor(host: HTMLElement, token: string): string {
  const probe = host.appendChild(document.createElement('span'));
  probe.style.color = `var(${token})`;
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

/**
 * The screen that covers the whole page while the first page of stories loads. The text shows at once.
 * The Paper Shaders heatmap of the app logo loads after it, in its own chunk, and has the colors of the theme.
 * The heatmap stands still. The rings of the CSS animation give the motion, and they are off with reduced motion. With no WebGL, only the text shows.
 */
@Component({
  selector: 'app-loading-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <div class="ring"></div>
    <div class="ring"></div>
    <div class="ring"></div>
    <div #shader class="shader"></div>
    <p class="label">{{ label() }}</p>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: radial-gradient(
        circle farthest-corner at center,
        color-mix(in oklab, var(--color-primary-container) 38%, var(--color-surface-lowest)) 0%,
        color-mix(in oklab, var(--color-primary-container) 30%, var(--color-surface-lowest)) 12%,
        color-mix(in oklab, var(--color-primary-container) 19%, var(--color-surface-lowest)) 28%,
        color-mix(in oklab, var(--color-primary-container) 9%, var(--color-surface-lowest)) 46%,
        color-mix(in oklab, var(--color-primary-container) 3%, var(--color-surface-lowest)) 68%,
        var(--color-surface-lowest) 100%
      );
    }

    .ring {
      position: absolute;
      inset-block-start: 50%;
      inset-inline-start: 50%;
      width: 120vmax;
      aspect-ratio: 1;
      translate: -50% -50%;
      border-radius: 50%;
      background: radial-gradient(
        in oklab circle closest-side,
        transparent 0%,
        transparent 40%,
        color-mix(in oklab, var(--color-heat-2) 22%, transparent) 62%,
        color-mix(in oklab, var(--color-heat-2) 10%, transparent) 80%,
        transparent 100%
      );
      opacity: 0;
      scale: 0.05;
      animation: ring-out 4800ms cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
    }

    .ring:nth-child(2) {
      animation-delay: 1600ms;
    }

    .ring:nth-child(3) {
      animation-delay: 3200ms;
    }

    .shader {
      position: absolute;
      inset: 0;
      mask-image: radial-gradient(
        circle 60vmax at center,
        #000 0%,
        rgb(0 0 0 / 85%) 12%,
        rgb(0 0 0 / 55%) 28%,
        rgb(0 0 0 / 25%) 46%,
        rgb(0 0 0 / 7%) 68%,
        transparent 100%
      );
      opacity: 0;
      transition: opacity 400ms var(--ease-out);
    }

    .shader.ready {
      opacity: 1;
    }

    .label {
      position: absolute;
      inset-block-end: 10vh;
      margin: 0;
      color: var(--color-on-surface);
      font-weight: 500;
      animation: pulse 1600ms ease-in-out infinite;
    }

    :host(.screen-leave) {
      pointer-events: none;
      animation: screen-leave 600ms var(--ease-exit) forwards;
    }

    @keyframes ring-out {
      10% {
        opacity: 1;
      }

      to {
        opacity: 0;
        scale: 1;
      }
    }

    @keyframes pulse {
      50% {
        opacity: 0.8;
      }
    }

    @keyframes screen-leave {
      to {
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .ring {
        display: none;
      }

      .label,
      :host(.screen-leave) {
        animation: none;
      }

      .shader {
        transition: none;
      }
    }
  `,
})
export class LoadingScreen {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly shader = viewChild.required<ElementRef<HTMLElement>>('shader');
  protected readonly label = translateSignal('list.loadingFeed');

  constructor() {
    afterNextRender(() => void this.mountShader());
  }

  private async mountShader(): Promise<void> {
    const target = this.shader().nativeElement;
    try {
      const image = new Image();
      image.src = TEXTURE_URL;
      const [paper] = await Promise.all([import('@paper-design/shaders'), image.decode()]);
      const scale = pictureScale(target);
      if (!target.isConnected || !Number.isFinite(scale)) {
        return;
      }
      const sizing = paper.defaultObjectSizing;
      const colors = HEAT_COLORS.map((token) =>
        paper.getShaderColorFromString(tokenColor(this.host, token)),
      );
      new paper.ShaderMount(
        target,
        paper.heatmapFragmentShader,
        {
          u_image: image,
          u_imageAspectRatio: image.naturalWidth / image.naturalHeight,
          u_contour: 0.9,
          u_angle: 0,
          u_noise: 0.12,
          u_innerGlow: 0.5,
          u_outerGlow: 0.9,
          u_colorBack: paper.getShaderColorFromString(
            tokenColor(this.host, '--color-surface-lowest'),
          ),
          u_colors: colors,
          u_colorsCount: colors.length,
          u_fit: paper.ShaderFitOptions[sizing.fit],
          u_scale: scale,
          u_rotation: sizing.rotation,
          u_originX: sizing.originX,
          u_originY: sizing.originY,
          u_offsetX: sizing.offsetX,
          u_offsetY: sizing.offsetY,
          u_worldWidth: sizing.worldWidth,
          u_worldHeight: sizing.worldHeight,
        },
        undefined,
        0,
        4000,
      );
      target.classList.add('ready');
    } catch {
      // No WebGL or no chunk: the text stays, and the screen works without the heatmap.
    }
  }
}
