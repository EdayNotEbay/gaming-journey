// Limit stored cover images to small JPEG data URLs that fit inside a D1 row.
export const coverDataLimit = 240000; // Allow up to 240 KB of encoded image data.
export const coverFileLimit = 10 * 1024 * 1024; // Allow source image files up to 10 MB.
export const coverFileTypes = ["image/jpeg", "image/png", "image/webp"]; // Accept common raster image formats.
const jpegPrefix = "data:image/jpeg;base64,"; // Identify a stored JPEG upload.

// Check whether a cover is an ordinary web image URL.
export function isCoverUrl(value) { // Receive the supplied cover string.
  if (typeof value !== "string" || value.length > 4096) { // Reject non-text values and unusually large URLs.
    return false; // Report an invalid URL.
  } // Finish validating the input size.
  try { // Parse the URL without requesting it.
    const url = new URL(value); // Read the URL protocol.
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname !== ""; // Permit only normal web URLs.
  } catch { // Handle a malformed URL.
    return false; // Report an invalid URL.
  } // Finish checking the URL.
} // Finish the URL validator.

// Decode a small uploaded JPEG without accepting executable image formats.
export function decodeUploadedCover(value) { // Receive the submitted image data URL.
  if (typeof value !== "string" || value.length > coverDataLimit || value.startsWith(jpegPrefix) === false) { // Check the file type and storage limit.
    return null; // Reject an invalid upload.
  } // Finish validating the encoded size.
  try { // Decode the base64 text.
    const encoded = value.slice(jpegPrefix.length); // Remove the JPEG data URL prefix.
    if (/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) === false) { // Validate the base64 alphabet.
      return null; // Reject invalid characters.
    } // Finish checking the base64 format.
    const bytes = Uint8Array.from(atob(encoded), function (character) { return character.charCodeAt(0); }); // Convert the decoded string into binary bytes.
    if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 || bytes[bytes.length - 2] !== 255 || bytes[bytes.length - 1] !== 217) { // Check the JPEG start and end markers.
      return null; // Reject non-JPEG content.
    } // Finish checking JPEG markers.
    return bytes; // Return the validated image bytes.
  } catch { // Handle invalid base64 encoding.
    return null; // Reject a failed decode.
  } // Finish decoding the image.
} // Finish the upload validator.
