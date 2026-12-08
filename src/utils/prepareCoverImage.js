import { coverDataLimit, coverFileLimit, coverFileTypes, decodeUploadedCover } from "../data/coverImages.js"; // Import the shared cover validation rules.

// Check whether a remote cover loads as an actual browser-readable image.
export function validateCoverImageUrl(url) { // Receive the checked HTTP or HTTPS address.
  return new Promise(function (resolve, reject) { // Wait for the remote image to finish loading.
    const image = new Image(); // Load the cover without requiring cross-origin fetch permissions.
    function finish(valid) { // Handle the load result and clean up.
      clearTimeout(timeout); // Cancel the timeout when loading finishes.
      image.onload = null; // Remove the load listener.
      image.onerror = null; // Remove the error listener.
      if (valid) { // Check whether the browser loaded a real image.
        resolve(); // Allow the game preview.
        return; // Finish successful validation.
      } // Finish checking the load result.
      reject(new Error("Cover image could not load. Use a direct image URL or upload a JPG, PNG or WebP file.")); // Explain how to correct the cover.
    } // Finish handling the result.
    const timeout = setTimeout(function () { // Limit the time spent checking an unavailable cover.
      finish(false); // Reject the unavailable image.
      image.removeAttribute("src"); // Stop the pending image request.
    }, 10000); // Allow up to ten seconds for loading.
    image.onload = function () { finish(image.naturalWidth > 0 && image.naturalHeight > 0); }; // Require valid image dimensions.
    image.onerror = function () { finish(false); }; // Reject webpages and broken image links.
    image.src = url; // Request the image, including any original query parameters.
  }); // Finish waiting for the remote cover.
} // Finish the remote image validator.

// Resize and encode an uploaded image for permanent D1 storage.
export async function prepareCoverImage(file) { // Receive the selected local image file.
  if (coverFileTypes.includes(file.type) === false || file.size === 0 || file.size > coverFileLimit) { // Check the source format and size.
    throw new Error("Choose a JPG, PNG or WebP image under 10 MB."); // Explain the accepted file types and size.
  } // Finish validating the source file.
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer()); // Read the selected file signature.
  const jpeg = header[0] === 255 && header[1] === 216 && header[2] === 255; // Recognize JPEG image data.
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every(function (byte, index) { return header[index] === byte; }); // Recognize PNG image data.
  const webp = String.fromCharCode(...header.slice(0, 4)) === "RIFF" && String.fromCharCode(...header.slice(8, 12)) === "WEBP"; // Recognize WebP image data.
  if ((file.type === "image/jpeg" && jpeg || file.type === "image/png" && png || file.type === "image/webp" && webp) === false) { // Check that the actual file matches its supported image type.
    throw new Error("Invalid image file. Choose a JPG, PNG or WebP image."); // Reject files renamed to look like images.
  } // Finish checking the image signature.
  let image; // Store the decoded image.
  try { // Check whether the selected file is a readable image.
    image = await createImageBitmap(file); // Decode the selected file in the browser.
  } catch { // Handle invalid or damaged image files.
    throw new Error("Invalid or damaged image. Choose a JPG, PNG or WebP file."); // Give the user a clear correction.
  } // Finish decoding the file.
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
