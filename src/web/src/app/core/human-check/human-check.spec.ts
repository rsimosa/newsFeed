import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HumanCheck } from './human-check';

const SESSION = '/api/v1/session';

interface Widget {
  sitekey: string;
  callback: (token: string) => void;
  'error-callback': () => void;
}

describe('HumanCheck', () => {
  let http: HttpTestingController;
  let check: HumanCheck;
  let widgets: Widget[];
  const remove = vi.fn();

  function stubWidgetApi(): void {
    vi.stubGlobal('turnstile', {
      render: (_container: HTMLElement, options: Widget) => {
        widgets.push(options);
        return 'widget-1';
      },
      remove,
    });
  }

  beforeEach(() => {
    widgets = [];
    remove.mockClear();
    stubWidgetApi();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    check = TestBed.inject(HumanCheck);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
    document.querySelectorAll('.human-check').forEach((element) => element.remove());
  });

  it.each([
    ['the API needs no session', { required: false, siteKey: '', scriptUrl: '', active: true }],
    [
      'the browser has a session',
      { required: true, siteKey: 'site', scriptUrl: 'https://cf.test/api.js', active: true },
    ],
  ])('does nothing more when %s, and asks only once', async (_name, session) => {
    const first = check.ensure();
    http.expectOne(SESSION).flush(session);
    await first;
    await check.ensure();

    expect(widgets).toHaveLength(0);
  });

  it('runs the widget and posts its token when the API needs a session', async () => {
    const done = check.ensure();
    http.expectOne(SESSION).flush({
      required: true,
      siteKey: 'site',
      scriptUrl: 'https://cf.test/api.js',
      active: false,
    });
    await vi.waitFor(() => expect(widgets).toHaveLength(1));
    expect(widgets[0].sitekey).toBe('site');
    expect(document.querySelector('.human-check')).not.toBeNull();

    widgets[0].callback('the-token');
    const post = await vi.waitFor(() => http.expectOne({ method: 'POST', url: SESSION }));
    expect(post.request.body).toEqual({ challengeToken: 'the-token' });
    post.flush(null, { status: 204, statusText: 'No Content' });
    await done;

    expect(remove).toHaveBeenCalledWith('widget-1');
    expect(document.querySelector('.human-check')).toBeNull();
  });

  it('fails when the widget fails, and asks again on the next call', async () => {
    const failed = check.ensure();
    http.expectOne(SESSION).flush({
      required: true,
      siteKey: 'site',
      scriptUrl: 'https://cf.test/api.js',
      active: false,
    });
    await vi.waitFor(() => expect(widgets).toHaveLength(1));
    widgets[0]['error-callback']();

    await expect(failed).rejects.toThrow('The human check failed.');
    expect(remove).toHaveBeenCalled();
    expect(document.querySelector('.human-check')).toBeNull();

    const again = check.ensure();
    http.expectOne(SESSION).flush({ required: false, siteKey: '', scriptUrl: '', active: true });
    await again;
  });

  it('shares one session call between calls that run together', async () => {
    const first = check.ensure();
    const second = check.ensure();
    http.expectOne(SESSION).flush({ required: false, siteKey: '', scriptUrl: '', active: true });

    await Promise.all([first, second]);
  });

  it('runs the widget again on renew, even when the old session looked active, and shares one check', async () => {
    const first = check.renew();
    const second = check.renew();
    http.expectOne(SESSION).flush({
      required: true,
      siteKey: 'site',
      scriptUrl: 'https://cf.test/api.js',
      active: true,
    });
    await vi.waitFor(() => expect(widgets).toHaveLength(1));
    widgets[0].callback('t');
    const post = await vi.waitFor(() => http.expectOne({ method: 'POST', url: SESSION }));
    post.flush(null, { status: 204, statusText: 'No Content' });

    await Promise.all([first, second]);
    expect(widgets).toHaveLength(1);
  });

  it('fails when the session call fails', async () => {
    const failed = check.ensure();
    http.expectOne(SESSION).flush(null, { status: 500, statusText: 'Server Error' });

    await expect(failed).rejects.toMatchObject({ status: 500 });
  });

  describe('when the page does not have the widget API yet', () => {
    const NEEDS_CHECK = {
      required: true,
      siteKey: 'site',
      scriptUrl: 'https://cf.test/api.js',
      active: false,
    };
    let append: ReturnType<typeof spyOnAppend>;

    function spyOnAppend() {
      return vi.spyOn(document.head, 'appendChild').mockImplementation((node) => node);
    }

    beforeEach(() => {
      vi.unstubAllGlobals();
      append = spyOnAppend();
    });

    afterEach(() => {
      append.mockRestore();
    });

    function appendedScript(index: number): HTMLScriptElement {
      const node = append.mock.calls[index][0];
      if (!(node instanceof HTMLScriptElement)) {
        throw new Error('The appended node is not a script.');
      }
      return node;
    }

    async function finishWidget(done: Promise<void>): Promise<void> {
      await vi.waitFor(() => expect(widgets).toHaveLength(1));
      widgets[0].callback('the-token');
      const post = await vi.waitFor(() => http.expectOne({ method: 'POST', url: SESSION }));
      post.flush(null, { status: 204, statusText: 'No Content' });
      await done;
    }

    it('adds the script of the widget, and runs the widget after the script loads', async () => {
      const done = check.ensure();
      http.expectOne(SESSION).flush(NEEDS_CHECK);
      await vi.waitFor(() => expect(append).toHaveBeenCalledTimes(1));
      const script = appendedScript(0);
      expect(script.src).toBe('https://cf.test/api.js');
      expect(script.async).toBe(true);

      stubWidgetApi();
      script.dispatchEvent(new Event('load'));
      await finishWidget(done);

      expect(remove).toHaveBeenCalledWith('widget-1');
    });

    it('fails when the script loads without the widget API, and adds the script again on the next call', async () => {
      const first = check.ensure();
      http.expectOne(SESSION).flush(NEEDS_CHECK);
      await vi.waitFor(() => expect(append).toHaveBeenCalledTimes(1));
      const removeScript = vi.spyOn(appendedScript(0), 'remove');
      appendedScript(0).dispatchEvent(new Event('load'));
      await expect(first).rejects.toThrow('The human check script did not start.');
      expect(removeScript).toHaveBeenCalledTimes(1);

      const second = check.ensure();
      http.expectOne(SESSION).flush(NEEDS_CHECK);
      await vi.waitFor(() => expect(append).toHaveBeenCalledTimes(2));
      appendedScript(1).dispatchEvent(new Event('error'));
      await expect(second).rejects.toThrow('The human check script did not load.');
    });

    it('fails when the script does not load, and adds the script again on the next call', async () => {
      const first = check.ensure();
      http.expectOne(SESSION).flush(NEEDS_CHECK);
      await vi.waitFor(() => expect(append).toHaveBeenCalledTimes(1));
      const removeScript = vi.spyOn(appendedScript(0), 'remove');
      appendedScript(0).dispatchEvent(new Event('error'));
      await expect(first).rejects.toThrow('The human check script did not load.');
      expect(removeScript).toHaveBeenCalledTimes(1);

      const second = check.ensure();
      http.expectOne(SESSION).flush(NEEDS_CHECK);
      await vi.waitFor(() => expect(append).toHaveBeenCalledTimes(2));
      stubWidgetApi();
      appendedScript(1).dispatchEvent(new Event('load'));
      await finishWidget(second);

      expect(remove).toHaveBeenCalledWith('widget-1');
    });
  });
});
