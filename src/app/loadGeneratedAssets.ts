import {
  ATLAS_ROLES,
  ATLAS_SPRITES,
  ATLAS_TEXTURES,
  type AtlasSpriteEntry,
  type AtlasTextureEntry,
} from "../assets/atlas";
import type { FrameAssets, Texture } from "../frame/assets";

const textureUrls = import.meta.glob("../assets/textures/*.png", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const spriteUrls = import.meta.glob("../assets/sprites/*.png", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

type AtlasFrameEntry = Pick<AtlasTextureEntry | AtlasSpriteEntry, "id" | "file" | "width" | "height">;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load generated asset ${url}`));
    image.src = url;
  });
}

async function decodeTexture(
  entry: AtlasFrameEntry,
  url: string,
  label: string,
): Promise<Texture> {
  const image = await loadImage(url);
  if (image.naturalWidth !== entry.width || image.naturalHeight !== entry.height) {
    throw new Error(
      `Generated ${label} "${entry.id}" is ${image.naturalWidth}x${image.naturalHeight}, expected ${entry.width}x${entry.height}; run npm run generate:assets`,
    );
  }
  const canvas = document.createElement("canvas");
  canvas.width = entry.width;
  canvas.height = entry.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) {
    throw new Error("Canvas 2D is unavailable to decode generated assets");
  }
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, entry.width, entry.height);
  return {
    width: entry.width,
    height: entry.height,
    pixels: new Uint8ClampedArray(imageData.data),
  };
}

/** Load the committed generated PNG atlas into renderer-ready pixels. */
export async function loadGeneratedAssets(): Promise<FrameAssets> {
  const textures: Record<string, Texture> = {};
  const sprites: Record<string, Texture> = {};
  await Promise.all([
    ...ATLAS_TEXTURES.map(async (entry) => {
      const url = textureUrls[`../assets/${entry.file}`];
      if (url === undefined) {
        throw new Error(
          `Missing generated texture file "${entry.file}"; run npm run generate:assets`,
        );
      }
      textures[entry.id] = await decodeTexture(entry, url, "texture");
    }),
    ...ATLAS_SPRITES.map(async (entry) => {
      const url = spriteUrls[`../assets/${entry.file}`];
      if (url === undefined) {
        throw new Error(
          `Missing generated sprite file "${entry.file}"; run npm run generate:assets`,
        );
      }
      sprites[entry.id] = await decodeTexture(entry, url, "sprite");
    }),
  ]);
  return {
    textures,
    wallTextureId: ATLAS_ROLES.wall,
    floorTextureId: ATLAS_ROLES.floor,
    ceilingTextureId: ATLAS_ROLES.ceiling,
    exitTextureId: ATLAS_ROLES.exit,
    sprites,
  };
}
