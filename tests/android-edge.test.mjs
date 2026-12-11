// Android: a swipe or a drifting tap that starts inside the system Back-gesture strip at either side edge is read as Back and
// leaves the game (REPORT 2026-12-10). On Android no button may start inside that strip, a stray Back while a run is live is
// caught once (the run pauses and a notice says how to leave), and the farm repaints itself after the canvas context is lost.
// Every check reads state or the page; none depends on a measured time or a frame rate.

const GUARD = 32; // CSS px kept clear at each side edge (Android's strip is 24 dp by default, ~32 dp at high sensitivity)
const SIZES = [[412, 915], [915, 412], [863, 256]]; // portrait phone, landscape phone, the site player's landscape frame

async function sizeTo(t, w, h) {
  await t.page.setViewportSize({ width: w, height: h });
  await t.waitFrames(3);
}
// every visible button in the menus and the HUD: its gaps to the four viewport edges
const buttons = (t) => t.page.evaluate(() => [...document.querySelectorAll('#screens button, #hud button')].filter((e) => {
  const cs = getComputedStyle(e), q = e.getBoundingClientRect();
  return q.width > 0 && q.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden]');
}).map((e) => {
  const q = e.getBoundingClientRect();
  return { id: e.id || e.dataset.act || e.textContent.trim().slice(0, 20), l: q.left, r: innerWidth - q.right, t: q.top, b: innerHeight - q.bottom, w: q.width };
}));
const sideOverflow = (t) => t.page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.panel, .title-wrap, .hud .top')].map((e) => e.scrollWidth - e.clientWidth)));
// every visible panel, the title column and the HUD row: their boxes, so a test can see each one sits inside the viewport
const panelBoxes = (t) => t.page.evaluate(() => [...document.querySelectorAll('.panel, .title-wrap, .hud .top')].filter((e) => e.getBoundingClientRect().width > 0 && !e.closest('[hidden]')).map((e) => {
  const q = e.getBoundingClientRect();
  return { cls: e.className, l: q.left, r: innerWidth - q.right };
}));
async function clearOfStrips(t, tag) {
  const bs = await buttons(t);
  t.expect(bs.length > 0, `${tag}: buttons found`);
  for (const b of bs) t.expect(b.l >= GUARD - 0.5 && b.r >= GUARD - 0.5, `${tag}: "${b.id}" clears both side strips (left ${b.l.toFixed(0)}, right ${b.r.toFixed(0)})`);
  const over = await sideOverflow(t);
  t.expect(over <= 0, `${tag}: nothing overflows sideways (${over}px)`);
  return bs;
}
// the HUD's top row: the pills and the pause button side by side, none on top of another
async function hudRowApart(t, tag) {
  const r = await t.page.evaluate(() => ['h-rings', 'h-scorepill', 'h-pause'].map((id) => { const q = document.getElementById(id).getBoundingClientRect(); return [q.left, q.right]; }));
  for (let i = 1; i < r.length; i++) t.expect(r[i][0] >= r[i - 1][1] - 0.5, `${tag}: HUD item ${i} starts after item ${i - 1} ends (${r[i][0].toFixed(0)} >= ${r[i - 1][1].toFixed(0)})`);
}
const bg = (t, o) => t.game('backGuard', o);
const settle = (t, ms = 150) => t.page.waitForTimeout(ms);
// a key press that is not a game key: a user activation, which the guard needs before it may add a history entry
const press = async (t) => { await t.page.keyboard.press('Shift'); await settle(t); };
const toastText = (t) => t.page.evaluate(() => document.getElementById('toast').textContent);

export const tests = [
  {
    name: 'android-01 buttons stay out of the Back-gesture strips on the title, the map, in play and on the pause panel',
    viewports: ['desktop'],
    async run(t) {
      await t.game('act', 'unlockAll');
      await bg(t, { android: true });
      for (const [w, h] of SIZES) {
        await sizeTo(t, w, h);
        const tag = `${w}x${h}`;
        await t.game('scene', 'title'); await t.waitFrames(3);
        await clearOfStrips(t, `${tag} title`);
        await t.shot(`android-title-${tag}`);
        await t.game('scene', 'map'); await t.waitFrames(3);
        await clearOfStrips(t, `${tag} map`);
        for (const side of ['right', 'left']) {
          await t.game('setState', { settings: { lureSide: side } });
          await t.game('newGame', { mode: 'endless', seed: 3 }); await t.game('pause'); await t.waitFrames(3);
          const bs = await clearOfStrips(t, `${tag} play, Lure on the ${side}`);
          t.expect(bs.some((b) => b.id === 'h-pause') && bs.some((b) => b.id === 'h-lure'), `${tag}: the pause and Lure buttons are on screen`);
          for (const b of bs) t.expect(b.t >= -0.5 && b.b >= -0.5, `${tag}: "${b.id}" inside the viewport`);
          await hudRowApart(t, `${tag} play`);
          if (side === 'right') await t.shot(`android-play-${tag}`);
        }
        await t.game('setState', { settings: { lureSide: 'right' } });
        await t.game('scene', 'pause'); await t.waitFrames(3);
        await clearOfStrips(t, `${tag} pause`);
      }
      await bg(t, { android: false });
    },
  },
  {
    name: 'android-02 off Android the layout keeps its edges, and no control is clipped at the three sizes',
    viewports: ['desktop'],
    async run(t) {
      await t.game('act', 'unlockAll');
      for (const [w, h] of SIZES) {
        await sizeTo(t, w, h);
        const tag = `${w}x${h}`;
        await t.game('scene', 'title'); await t.waitFrames(3);
        await t.checkLayout();
        await t.game('newGame', { mode: 'endless', seed: 3 }); await t.game('pause'); await t.waitFrames(3);
        await t.checkLayout();
        const bs = await buttons(t);
        const pause = bs.find((b) => b.id === 'h-pause');
        t.expect(pause && Math.abs(pause.r - 10) <= 1, `${tag}: without Android the pause button keeps its place (right ${pause && pause.r.toFixed(0)})`);
        for (const b of bs) t.expect(b.t >= -0.5 && b.b >= -0.5 && b.l >= -0.5 && b.r >= -0.5, `${tag}: "${b.id}" inside the viewport`);
        await hudRowApart(t, `${tag} play`);
      }
    },
  },
  {
    name: 'android-03 Back closes an open panel, one stray Back in a run is caught and pauses it, and the next Back leaves',
    viewports: ['desktop'],
    async run(t) {
      // put a page before the game, so a Back that is not caught has somewhere to go
      const url = t.page.url();
      await t.page.goto('about:blank');
      await t.page.goto(url, { waitUntil: 'load' });
      await t.page.waitForFunction(() => !!window.__game, null, { timeout: 10000 });
      await t.game('newGame', { level: 'l1', seed: 5 });
      await t.game('pause'); // the test clock: the run stands still unless stepped
      await t.waitFrames(2);

      t.expect(!(await bg(t)).armed, 'off Android the guard never arms');
      await press(t);
      let g = await bg(t);
      t.expect(!g.armed && !g.onEntry, 'off Android a press adds no history entry');

      await bg(t, { android: true });
      t.expect(!(await bg(t)).armed, 'not armed before a press');

      // the pause button is a press: it opens the pause panel and arms the guard; Back closes the panel and the run goes on
      await t.page.click('#h-pause');
      await settle(t);
      t.equal((await t.state()).screen, 'pause', 'the pause panel is open');
      g = await bg(t);
      t.expect(g.armed && g.onEntry && g.arms === 1, `the press on the pause button armed the guard ${JSON.stringify(g)}`);
      await t.page.evaluate(() => history.back());
      await settle(t, 300);
      let s = await t.state();
      g = await bg(t);
      t.equal([s.scene, s.screen, g.caught, g.armed], ['play', null, 1, false], 'Back closed the pause panel and stayed in the run');
      t.equal(await toastText(t), '', 'closing a panel shows no notice');

      // a press arms it again; a stray Back pauses the run and says how to leave
      await press(t);
      g = await bg(t);
      t.expect(g.armed && g.arms === 2, `a press in the run armed the guard again ${JSON.stringify(g)}`);
      await t.game('step', 30);
      await settle(t, 700); // a Back just after a panel closed is taken as the swipe that closed it, and stays quiet
      const before = (await t.state()).run;
      await t.page.evaluate(() => history.back());
      await settle(t, 300);
      g = await bg(t);
      s = await t.state();
      t.expect(g.caught === 2 && !g.armed, `the stray Back is caught ${JSON.stringify(g)}`);
      t.equal([s.scene, s.screen, s.paused], ['play', 'pause', true], 'still in the run, paused on the pause panel');
      t.equal([s.run.steps, s.run.rings, s.run.score, s.run.player.row, s.run.phase], [before.steps, before.rings, before.score, before.player.row, 'play'], 'the run is untouched');
      t.expect(/again to leave/.test(await toastText(t)), 'a notice says how to leave');
      await t.shot('back-caught', { wait: false });

      // unarmed, Back leaves as usual
      t.expect(!(await bg(t)).armed, 'not armed again until the next press');
      await t.page.evaluate(() => { setTimeout(() => history.back(), 0); }); // the page goes away under the call, so let it return first
      await t.page.waitForURL('about:blank', { timeout: 5000 });
      t.equal(t.page.url(), 'about:blank', 'the next Back leaves the page');
    },
  },
  {
    name: 'android-04 the guard stays down on the title and level card, and steps aside when the run ends or goes to the title',
    viewports: ['desktop'],
    async run(t) {
      await bg(t, { android: true });
      const len0 = await t.page.evaluate(() => history.length);
      await press(t);
      let g = await bg(t);
      t.expect(!g.armed && !g.live && g.arms === 0, `a press on the title does not arm ${JSON.stringify(g)}`);
      await t.game('newGame', { level: 'l1', seed: 5, intro: true }); await t.waitFrames(2);
      await press(t);
      g = await bg(t);
      t.expect(!g.armed && !g.live, `a press on the level card does not arm ${JSON.stringify(g)}`);
      t.equal(await t.page.evaluate(() => history.length), len0, 'no history entries yet');

      // Go on the level card starts the run and arms it (the press's own handler runs first)
      await t.page.click('#screens [data-act="go"]');
      await settle(t);
      await t.game('pause');
      g = await bg(t);
      t.expect(g.armed && g.onEntry && g.live, `Go arms the run ${JSON.stringify(g)}`);
      await t.game('scene', 'title');
      await settle(t, 300);
      g = await bg(t);
      t.expect(!g.armed && !g.onEntry && !g.live, `the title disarms and steps off the entry ${JSON.stringify(g)}`);
      t.equal(g.caught, 0, 'stepping off is not counted as a caught Back');

      // the end of a run steps off too: a won level, and a lost Moonlight Run
      await t.game('newGame', { level: 'l1', seed: 5 }); await t.game('pause');
      await press(t);
      t.expect((await bg(t)).armed, 'armed in a live level');
      await t.game('act', 'replay');
      await settle(t, 300);
      g = await bg(t);
      t.expect((await t.state()).run.phase !== 'play' && !g.armed && !g.onEntry && !g.live, `the end of the level disarms ${JSON.stringify(g)}`);
      await press(t);
      t.expect(!(await bg(t)).armed, 'a press after the run ended does not arm');

      await t.game('newGame', { mode: 'endless', seed: 3 }); await t.game('pause');
      await press(t);
      t.expect((await bg(t)).armed, 'armed in a live Moonlight Run');
      await t.game('setState', { rings: 1 });
      await t.stepUntil((s) => s.run.phase !== 'play', { max: 20000, chunk: 200, label: 'the lantern ends the run' });
      await settle(t, 300);
      g = await bg(t);
      t.expect(!g.armed && !g.onEntry, `the end of the run disarms ${JSON.stringify(g)}`);
      t.equal(g.caught, 0, 'no Back was caught');
      await bg(t, { android: false });
    },
  },
  {
    name: 'android-05 the farm is drawn again after the canvas context comes back',
    viewports: ['desktop'],
    async run(t) {
      await t.game('newGame', { level: 'l1', seed: 5 });
      await t.waitFrames(3);
      const before = await t.game('canvasLoss');
      t.expect(!before.lost, `not lost at the start ${JSON.stringify(before)}`);
      await t.page.evaluate(() => document.getElementById('view').dispatchEvent(new Event('contextlost')));
      let s = await t.state();
      t.expect((await t.game('canvasLoss')).lost, 'contextlost noted');
      t.equal(s.screen, 'pause', 'a lost canvas pauses the run');
      await t.page.evaluate(() => document.getElementById('view').dispatchEvent(new Event('contextrestored')));
      await settle(t, 200);
      const after = await t.game('canvasLoss');
      t.equal([after.lost, after.recoveries], [false, before.recoveries + 1], 'one recovery');
      s = await t.state();
      t.equal([s.scene, s.screen, s.run.phase], ['play', 'pause', 'play'], 'still in the run, on the pause panel');
      await t.page.click('#screens [data-act="resume"]');
      await t.game('pause');
      await t.waitFrames(3);
      const px = await t.page.evaluate(() => { const c = document.getElementById('view'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++; return n; });
      t.expect(px > 100, `the farm canvas has a picture again (${px} sampled pixels)`);
      await t.shot('after-context-restore');
    },
  },
  {
    name: 'android-06 every menu panel fits inside the viewport on narrow phones and the short site-player frames, Android on and off',
    viewports: ['desktop'],
    async run(t) {
      // the sticky button row at the foot of a panel once kept the wide panel's -22 px side margins in the narrow layout
      // (padding 14 px), so it reached 8 px past each side of the panel and the panel could be nudged sideways (2026-12-11)
      await t.game('act', 'unlockAll');
      const scenes = ['map', 'help', 'settings', 'notebook', 'credits', 'scores', 'records', 'trophies', 'pause', 'win', 'fail'];
      for (const android of [false, true]) {
        await bg(t, { android });
        for (const [w, h] of [[360, 780], [390, 844], [412, 915], [863, 256], [844, 300]]) {
          await sizeTo(t, w, h);
          for (const sc of scenes) {
            const tag = `${android ? 'Android' : 'no Android'} ${w}x${h} ${sc}`;
            await t.game('scene', sc); await t.waitFrames(3);
            const over = await sideOverflow(t);
            t.expect(over <= 0, `${tag}: nothing overflows sideways (${over}px)`);
            const ps = await panelBoxes(t);
            t.expect(ps.some((p) => /\bpanel\b/.test(p.cls)), `${tag}: a panel is up`);
            for (const p of ps) t.expect(p.l >= -0.5 && p.r >= -0.5, `${tag}: "${p.cls}" inside the viewport (left ${p.l.toFixed(0)}, right ${p.r.toFixed(0)})`);
            const row = await t.page.evaluate(() => {
              const pn = [...document.querySelectorAll('.panel')].find((e) => e.getBoundingClientRect().width > 0), r = pn && pn.querySelector(':scope > .menu.row:last-child');
              if (!r) return null;
              const a = pn.getBoundingClientRect(), b = r.getBoundingClientRect();
              return { l: b.left - a.left, r: a.right - b.right };
            });
            if (row) t.expect(row.l >= -0.5 && row.r >= -0.5, `${tag}: the panel's button row stays inside it (left ${row.l.toFixed(0)}, right ${row.r.toFixed(0)})`);
            if (sc === 'map' && !android) await t.shot(`panel-fit-map-${w}x${h}`);
            if (sc === 'win' && android && w < 520) await t.shot(`panel-fit-win-android-${w}x${h}`);
          }
        }
      }
      await bg(t, { android: false });
    },
  },
];
