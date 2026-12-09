import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import { Game, SceneName } from './game';
import { TitleScene } from './scenes/title';
import { DigScene } from './scenes/dig';
import { DriveScene } from './scenes/drive';
import { CraneScene } from './scenes/crane';
import { FinaleScene } from './scenes/finale';
import { state } from './state';

async function boot() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('900 40px Nunito', 'RAFFI Здравей'),
        document.fonts.load('800 40px Nunito', 'Рафи abc'),
      ]),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
  } catch { /* fall back to system font */ }
  const game: Game = new Game(canvas, {
    title: () => new TitleScene(game),
    dig: () => new DigScene(game),
    drive: () => new DriveScene(game),
    crane: () => new CraneScene(game),
    finale: () => new FinaleScene(game),
  });
  const params = new URLSearchParams(location.search);
  const start = (params.get('scene') as SceneName) || 'title';
  game.start(['title', 'dig', 'drive', 'crane', 'finale'].includes(start) ? start : 'title');
  document.getElementById('boot')?.remove();
  (window as unknown as { __raffi: unknown }).__raffi = { game, state };
}

boot();
