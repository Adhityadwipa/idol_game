// Adegan demo: panggung kecil dengan idol menari (bukti mesin sprite + PixiJS).
import { AnimatedSprite, Container, Graphics, Sprite, type Application } from 'pixi.js';
import { ANIMATIONS, type AnimationId } from '@/sprites/body/anchors';
import type { Appearance } from '@/sprites/character';
import { characterTexture, renderTemplate } from '@/sprites/render';
import { EMOTES } from '@/sprites/emotes';
import type { OutfitSprite } from '@/data/schemas';

export interface ShowcaseIdol {
  app: Appearance;
  outfit: OutfitSprite | null;
  anim: AnimationId;
}

export function buildShowcase(app: Application, w: number, h: number, idols: ShowcaseIdol[], reduceMotion: boolean): () => void {
  const root = new Container();
  app.stage.addChild(root);
  // backdrop LED + lantai panggung
  const bg = new Graphics();
  bg.rect(0, 0, w, h).fill(0x1b1429);
  for (let x = 0; x < w; x += 16) bg.rect(x, 0, 8, h * 0.62).fill({ color: x % 32 ? 0x2e2244 : 0x4b3a6b });
  bg.rect(0, h * 0.62, w, h * 0.38).fill(0x4b3a6b);
  for (let x = 0; x < w; x += 24) bg.rect(x, h * 0.62, 12, 2).fill(0x7a5fa3);
  bg.rect(0, h * 0.62 - 2, w, 2).fill(0xff6fa8);
  root.addChild(bg);
  // lampu sorot
  const beams = new Graphics();
  for (let i = 0; i < 4; i++) {
    const x = (w / 5) * (i + 1);
    beams.poly([x - 6, 0, x + 6, 0, x + 40 - i * 20, h * 0.9, x - 40 + i * 20, h * 0.9]).fill({ color: i % 2 ? 0xff6fa8 : 0x4fa3ff, alpha: 0.12 });
  }
  root.addChild(beams);

  const scale = 2;
  const floorY = Math.round(h * 0.86);
  idols.forEach((idol, i) => {
    const frames = ANIMATIONS[idol.anim].frames.map((_, f) => characterTexture(idol.app, idol.outfit, idol.anim, f));
    const spr = new AnimatedSprite(frames);
    spr.animationSpeed = ANIMATIONS[idol.anim].fps / 60;
    spr.anchor.set(0.5, 1);
    spr.scale.set(scale);
    const n = idols.length;
    spr.x = Math.round((w / (n + 1)) * (i + 1));
    spr.y = floorY - (i % 2) * 10;
    if (!reduceMotion) spr.play();
    root.addChild(spr);
    if (i === 1) {
      const em = new Sprite(renderTemplate(EMOTES.heart.template, { primary: EMOTES.heart.primary }));
      em.anchor.set(0.5, 1);
      em.scale.set(scale);
      em.x = spr.x + 14;
      em.y = spr.y - 32 * scale - 2;
      root.addChild(em);
    }
  });
  return () => {
    root.destroy({ children: true });
  };
}
