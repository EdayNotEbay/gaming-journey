import { coverDataLimit, coverFileLimit, coverFileTypes, decodeUploadedCover } from "../data/coverImages.js"; // Import the shared cover validation rules.

// Resize and encode an uploaded image for permanent D1 storage.
export async function prepareCoverImage(file) { // Receive the selected local image file.
  if (coverFileTypes.includes(file.type) === false || file.size === 0 || file.size > coverFileLimit) { // Check the source format and size.
    throw new Error("Choose a JPG, PNG or WebP image under 10 MB."); // Explain the accepted file types and size.
  } // Finish validating the source file.
  const image = await createImageBitmap(file); // Decode the selected file in the browser.
  try { // Resize the image and release its decoded memory afterward.
    const canvas = document.createElement("canvas"); // Create an offscreen image-processing canvas.
    const drawing = canvas.getContext("2d"); // Obtain the drawing context.
    if (drawing === null) { // Check whether image processing is supported.
      throw new Error("This browser could not prepare the cover."); // Report a missing canvas context.
    } // Finish checking the drawing context.
    let maxDimension = 720; // Start with a cover suitable for high-resolution game cards.
    while (maxDimension >= 240) { // Reduce oversized covers until they fit the storage budget.
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height)); // Preserve the artwork aspect ratio.
      canvas.width = Math.max(1, Math.round(image.width * scale)); // Set the resized width.
      canvas.height = Math.max(1, Math.round(image.height * scale)); // Set the resized height.
      drawing.fillStyle = "#ffffff"; // Use a white background for transparent source images.
      drawing.fillRect(0, 0, canvas.width, canvas.height); // Fill the image background.
      drawing.drawImage(image, 0, 0, canvas.width, canvas.height); // Draw the resized artwork.
      const cover = canvas.toDataURL("image/jpeg", 0.8); // Compress the artwork as a JPEG.
      if (cover.length <= coverDataLimit && decodeUploadedCover(cover) !== null) { // Check the storage size and file signature.
        return cover; // Return the compressed cover for the preview and save request.
      } // Finish checking the compressed cover.
      maxDimension = Math.floor(maxDimension * 0.75); // Reduce the maximum size before the next attempt.
    } // Finish resizing the cover.
    throw new Error("This cover could not be compressed. Choose a smaller image."); // Explain an unusually large or invalid cover.
  } finally { // Always release the decoded image.
    image.close(); // Free the image bitmap when processing finishes.
  } // Finish processing the source image.
} // Finish the cover preparation helper.
