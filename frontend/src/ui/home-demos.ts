import type { DemoId } from '../demos';

export interface DemoCard { id: DemoId; title: string; blurb: string }

export const demoShot = (id: DemoId, mode: 'light' | 'dark'): string => `/demo-thumbs/${id}-${mode}.webp`;

export const DEMO_CARDS: readonly DemoCard[] = [
  {
    id: 'poster', title: 'Poster and type', blurb: 'A festival poster and its programme: gradients, a gradient mesh, a blend, type on a path, columns and graphic styles.',
  },
  {
    id: 'icons', title: 'Icons and a logo', blurb: 'Twelve icons on their own artboards, made with Pathfinder, Shape Crafter and compound paths, and a radial repeat logo.',
  },
  {
    id: 'pattern', title: 'Patterns and colour', blurb: 'A seamless pattern swatch, a blend, an envelope, an extruded 3D badge and three colourways from Recolor Art.',
  },
];
