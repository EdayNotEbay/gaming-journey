import { isCoverUrl, decodeUploadedCover } from "../../src/data/coverImages.js"; // Validate web URLs and compressed uploads.
import baseGames from "../../src/data/games.js"; // Import the built-in game library that ships with the website.
import { getPlatformTimelineYear } from "../../src/data/platformTimelineYears.js"; // Import the shared temporary platform-year rule.
import { isAdminAuthenticated } from "../../src/server/auth.js"; // Import the reusable administrator-session checker.

// Convert one D1 row into the same shape used by the React website.
function mapDatabaseGame(row) { // Receive one game row from D1.
  return { // Return the React-friendly game object.
    id: 100000 + row.id, // Keep D1-added IDs separate from the built-in game IDs.
    name: row.name, // Return the stored game title.
    platform: row.platform, // Return the stored platform.
    genres: JSON.parse(row.genres), // Convert the stored JSON genre text back into an array.
    rating: row.rating, // Return the personal rating.
    timelineDate: getPlatformTimelineYear(row.platform), // Use the temporary platform year for every D1-added game.
    isFavorite: row.is_favorite === 1, // Convert the stored favorite number into a boolean.
    cover: row.cover, // Return the stored cover image URL.
    isAdded: true, // Mark this game as a D1-added title for unranked display and admin behavior.
  }; // Finish returning the mapped game.
} // Finish the D1 game mapper.

// Serve a stored image separately so the game library does not transfer large image strings.
async function getUploadedCover(context, idText) { // Receive the requested public game cover ID.
  const gameId = Number(idText); // Convert the requested ID to a number.
  if (context.env.DB === undefined || Number.isSafeInteger(gameId) === false || gameId < 1) { // Check the binding and requested ID.
    return new Response("Cover not found.", { status: 404 }); // Reject an unavailable image.
  } // Finish checking the request.
  const row = await context.env.DB.prepare("SELECT cover FROM added_games WHERE id = ?").bind(gameId).first(); // Load only the requested stored cover.
  if (row === null) { // Check whether the game still exists.
    return new Response("Cover not found.", { status: 404 }); // Report a missing game.
  } // Finish checking the game.
  const bytes = decodeUploadedCover(row.cover); // Verify and decode the uploaded JPEG.
  if (bytes === null) { // Check whether this game has an uploaded image.
    return new Response("Cover not found.", { status: 404 }); // Do not serve URL or invalid image content.
  } // Finish checking the cover.
  return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=300" } }); // Return the public JPEG with an explicit safe image content type.
} // Finish serving the uploaded cover.

// Return the built-in games plus every game added through the admin page.
export async function onRequestGet(context) { // Handle public game-library requests.
  const coverId = new URL(context.request.url).searchParams.get("cover"); // Check whether this request is for an uploaded image.
  if (coverId !== null) { // Separate image requests from game-library requests.
    return getUploadedCover(context, coverId); // Serve the requested cover instead of JSON.
  } // Finish checking for an image request.
  let addedGames = []; // Start with no D1-added games.
  let databaseReady = false; // Track whether the D1 database is connected and initialized.
  if (context.env.DB !== undefined) { // Check whether the D1 binding exists.
    try { // Start protected D1 loading.
      const result = await context.env.DB.prepare("SELECT id, name, platform, genres, rating, timeline_date, is_favorite, CASE WHEN cover LIKE 'data:image/jpeg;base64,%' THEN '/api/games?cover=' || id ELSE cover END AS cover FROM added_games ORDER BY id ASC").all(); // Load every administrator-added game.
      addedGames = result.results.map(mapDatabaseGame); // Convert every D1 row into website game data.
      databaseReady = true; // Confirm that the database binding and table are working.
    } catch { // Handle a missing table during initial Cloudflare setup.
      addedGames = []; // Keep the public site using only the built-in games.
    } // Finish protected D1 loading.
  } // Finish checking the D1 binding.
  return Response.json({ games: baseGames.concat(addedGames), databaseReady: databaseReady }); // Return the complete public game library.
} // Finish the public game-library handler.

// Save one new game after verifying the administrator session.
export async function onRequestPost(context) { // Handle administrator game-creation requests.
  const authenticated = await isAdminAuthenticated(context); // Check the signed administrator session cookie.
  if (authenticated === false) { // Check whether the visitor is allowed to add games.
    return Response.json({ message: "Administrator login required." }, { status: 401 }); // Reject unauthenticated game creation.
  } // Finish checking administrator access.
  if (context.env.DB === undefined) { // Check whether the D1 binding exists.
    return Response.json({ message: "D1 database binding is not configured yet." }, { status: 503 }); // Explain the missing Cloudflare binding.
  } // Finish checking the D1 binding.
  let body; // Prepare to read the submitted game data.
  try { // Parse the request body.
    body = await context.request.json(); // Read the submitted game data.
  } catch { // Handle invalid JSON.
    return Response.json({ message: "Invalid game data." }, { status: 400 }); // Reject a malformed request.
  } // Finish parsing the request.
  if (body === null || typeof body !== "object") { // Ensure the request contains game data.
    return Response.json({ message: "Invalid game data." }, { status: 400 }); // Reject missing fields.
  } // Finish checking the request.
  if (typeof body.name !== "string" || body.name.trim() === "") { // Validate the game title.
    return Response.json({ message: "Game name is required." }, { status: 400 }); // Reject an empty game title.
  } // Finish validating the game title.
  if (typeof body.platform !== "string" || getPlatformTimelineYear(body.platform.trim()) === "") { // Validate the platform.
    return Response.json({ message: "Platform is required." }, { status: 400 }); // Reject an empty platform.
  } // Finish validating the platform.
  if (Array.isArray(body.genres) === false || body.genres.length === 0 || body.genres.length > 50 || body.genres.some(function (genre) { return typeof genre !== "string" || genre.trim() === "" || genre.length > 100; })) { // Validate each selected genre.
    return Response.json({ message: "At least one genre is required." }, { status: 400 }); // Reject an empty genre array.
  } // Finish validating the genres.
  const rating = Number(body.rating); // Convert the submitted rating into a number.
  if (Number.isFinite(rating) === false || rating < 1 || rating > 5) { // Validate the rating range.
    return Response.json({ message: "Rating must be between 1 and 5." }, { status: 400 }); // Reject an invalid rating.
  } // Finish validating the rating.
  if (typeof body.cover !== "string" || (isCoverUrl(body.cover.trim()) === false && decodeUploadedCover(body.cover.trim()) === null)) { // Require a web URL or a valid compressed JPEG.
    return Response.json({ message: "Enter a valid cover image URL or upload an image." }, { status: 400 }); // Reject invalid or missing artwork.
  } // Finish validating the cover image.
  const duplicate = await context.env.DB.prepare("SELECT id FROM added_games WHERE LOWER(name) = LOWER(?) AND LOWER(platform) = LOWER(?) LIMIT 1").bind(body.name.trim(), body.platform.trim()).first(); // Check whether this title and platform were already added through D1.
  if (duplicate !== null) { // Check whether a matching D1 game already exists.
    return Response.json({ message: "That game is already saved for this platform." }, { status: 409 }); // Prevent duplicate D1 game entries.
  } // Finish checking for duplicates.
  const favoriteValue = 0; // Start the favorite database value as false.
  let storedFavoriteValue = favoriteValue; // Create the mutable favorite value used by D1.
  if (body.isFavorite === true) { // Check whether the submitted game is a favorite.
    storedFavoriteValue = 1; // Store favorites as one in SQLite.
  } // Finish checking the favorite state.
  const storedTimelineDate = getPlatformTimelineYear(body.platform.trim()); // Store the temporary platform year instead of a manually entered date.
  const genresText = JSON.stringify([...new Set(body.genres.map(function (genre) { return genre.trim(); }))]); // Convert the genre array into JSON text for SQLite storage.
  const result = await context.env.DB.prepare("INSERT INTO added_games (name, platform, genres, rating, timeline_date, is_favorite, cover) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(body.name.trim(), body.platform.trim(), genresText, rating, storedTimelineDate, storedFavoriteValue, body.cover.trim()).run(); // Insert the validated game into D1.
  return Response.json({ saved: true, id: result.meta.last_row_id }, { status: 201 }); // Confirm that the new game was permanently saved.
} // Finish the administrator game-creation handler.
