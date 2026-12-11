import { auth } from "@/lib/auth";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";

const f = createUploadthing();

// Seuls les utilisateurs connectés au dashboard peuvent envoyer des images.
const getUploader = async (req: Request) => {
  const session = await auth.api.getSession({ headers: req.headers });
  return session?.user ?? null;
};

// FileRouter for your app, can contain multiple FileRoutes
export const ourFileRouter = {
  // Define as many FileRoutes as you like, each with a unique routeSlug
  imageUploader: f({
    "image/png": { maxFileSize: "4MB", maxFileCount: 8 },
    "image/jpeg": { maxFileSize: "4MB", maxFileCount: 8 },
    "image/webp": { maxFileSize: "4MB", maxFileCount: 8 },
    "image/avif": { maxFileSize: "4MB", maxFileCount: 8 },
  })
    // Set permissions and file types for this FileRoute
    .middleware(async ({ req }) => {
      // This code runs on your server before upload
      const user = await getUploader(req);

      // If you throw, the user will not be able to upload
      if (!user) throw new UploadThingError("Unauthorized");

      // Whatever is returned here is accessible in onUploadComplete as `metadata`
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // This code RUNS ON YOUR SERVER after upload
      // !!! Whatever is returned here is sent to the clientside `onClientUploadComplete` callback
      return { uploadedBy: metadata.userId };
    }),
    
  // FileRoute for site images (homepage configuration)
  siteImages: f({
    "image/png": { maxFileSize: "4MB", maxFileCount: 1 },
    "image/jpeg": { maxFileSize: "4MB", maxFileCount: 1 },
    "image/webp": { maxFileSize: "4MB", maxFileCount: 1 },
    "image/avif": { maxFileSize: "4MB", maxFileCount: 1 },
  })
    .middleware(async ({ req }) => {
      // This code runs on your server before upload
      // Réservé aux utilisateurs connectés au dashboard
      const user = await getUploader(req);
      if (!user) throw new UploadThingError("Unauthorized");
      return { uploadedBy: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // This code RUNS ON YOUR SERVER after upload
      // Return data to be sent to client
      return {
        uploadedBy: metadata.uploadedBy,
        url: file.url,
        key: file.key
      };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
