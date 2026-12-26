/** Picture types the API accepts. The file picker offers only these. */
export const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp";

/** Largest file the picker takes before shrinking. The shrunk upload is far below the API's 2 MB. */
export const AVATAR_MAX_INPUT_BYTES = 10 * 1024 * 1024;

const AVATAR_SIZE = 256;

export class AvatarFileError extends Error {}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new AvatarFileError("That file could not be opened as a picture."));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Checks the chosen file and crops it to a centred 256×256 square, so uploads stay small and the
 * picture fills the round avatar. Returns a WebP, or a JPEG on browsers that can't write WebP.
 */
export async function prepareAvatar(file: File): Promise<Blob> {
  if (!AVATAR_ACCEPT.split(",").includes(file.type)) {
    throw new AvatarFileError("Please choose a JPG, PNG or WebP picture.");
  }
  if (file.size > AVATAR_MAX_INPUT_BYTES) {
    throw new AvatarFileError("That picture is larger than 10 MB.");
  }

  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  if (!side) throw new AvatarFileError("That file could not be opened as a picture.");

  const size = Math.min(AVATAR_SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AvatarFileError("Your browser could not prepare the picture.");

  // A white backdrop keeps transparent PNGs from turning black when saved as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    img,
    (img.naturalWidth - side) / 2,
    (img.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );

  const webp = await canvasToBlob(canvas, "image/webp", 0.9);
  if (webp && webp.type === "image/webp") return webp;

  const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.9);
  if (!jpeg) throw new AvatarFileError("Your browser could not prepare the picture.");
  return jpeg;
}
