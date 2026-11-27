import { createElement, type ComponentType } from "react";
import {
  generateUploadButton,
  generateUploadDropzone,
  generateReactHelpers,
} from "@uploadthing/react";

import type { OurFileRouter } from "../../app/api/uploadthing/core";
import { convertImagesToWebp } from "./image-to-webp";

// Les images (png, jpeg, avif) sont converties en WebP avant l'envoi à UploadThing.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function withWebp<C extends ComponentType<any>>(Component: C): C {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Wrapped = (props: any) =>
    createElement(Component, {
      ...props,
      onBeforeUploadBegin: async (files: File[]) => {
        const converted = await convertImagesToWebp(files);
        return props.onBeforeUploadBegin
          ? props.onBeforeUploadBegin(converted)
          : converted;
      },
    });
  return Wrapped as unknown as C;
}

export const UploadButton = withWebp(generateUploadButton<OurFileRouter>());
export const UploadDropzone = withWebp(generateUploadDropzone<OurFileRouter>());

const helpers = generateReactHelpers<OurFileRouter>();

// Hook pour upload programmatique (startUpload convertit en WebP)
export const useUploadThing = ((...args: Parameters<typeof helpers.useUploadThing>) => {
  const result = helpers.useUploadThing(...args);
  return {
    ...result,
    startUpload: async (files: File[], input?: unknown) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (result.startUpload as any)(await convertImagesToWebp(files), input),
  };
}) as typeof helpers.useUploadThing;

export const uploadFiles = (async (
  ...[endpoint, opts]: Parameters<typeof helpers.uploadFiles>
) =>
  helpers.uploadFiles(endpoint, {
    ...opts,
    files: await convertImagesToWebp(opts.files),
  } as typeof opts)) as typeof helpers.uploadFiles;
