import { useEffect, useRef, useState } from "react"; // Import React tools used by the admin login and game form.
import { getPlatformTimelineYear } from "../data/platformTimelineYears.js"; // Derive the year from the selected platform.
import { isCoverUrl } from "../data/coverImages.js"; // Validate ordinary image URLs.
import { prepareCoverImage, validateCoverImageUrl } from "../utils/prepareCoverImage.js"; // Validate remote images and resize local covers.
import useGames from "../hooks/useGames.js"; // Load the genres already used throughout the library.

// Keep the supported timeline platforms together.
const platformNames = [ // Start the supported platform list.
  "PS2", // Allow PS2 games.
  "PS3", // Allow PS3 games.
  "Xbox 360", // Allow Xbox 360 games.
  "Wii", // Allow Wii games.
  "Wii U", // Allow Wii U games.
  "Xbox One", // Allow Xbox One games.
  "Oculus Quest 2", // Allow Oculus Quest 2 games.
  "PC", // Allow PC games.
]; // Finish the supported platform list.

// Keep the empty Add Game form values together.
const emptyGameForm = { // Start the empty form object.
  name: "", // Store the game title field.
  platform: "PC", // Start the platform field with PC selected.
  genres: [], // Store the selected genre names as an array.
  rating: "5", // Store the personal rating field as form text.
  cover: "", // Store the game cover URL field.
  isFavorite: false, // Store whether the game should receive the favorite glow.
}; // Finish the empty form object.

// Display the protected Add Game admin page.
function AddGamePage() { // Create the Add Game page component.
  const [formData, setFormData] = useState(emptyGameForm); // Store the current game form values.
  const [coverFile, setCoverFile] = useState(null); // Store the selected local cover file.
  const [isPreparing, setIsPreparing] = useState(false); // Track image preparation before previewing.
  const fileInputRef = useRef(null); // Keep access to the native file input for clearing it.
  const formRevision = useRef(0); // Track form changes so stale asynchronous previews cannot be saved.
  const { games } = useGames(); // Read existing game genres from the current library.
  const genreOptions = [...new Set(games.flatMap(function (game) { return game.genres; }))].sort(); // Offer every unique genre used on the website.
  const [previewGame, setPreviewGame] = useState(null); // Store the latest validated game preview.
  const [statusMessage, setStatusMessage] = useState(""); // Store feedback shown below the form.
  const [password, setPassword] = useState(""); // Store the administrator password field.
  const [isAuthenticated, setIsAuthenticated] = useState(false); // Track whether the administrator session is active.
  const [isCheckingSession, setIsCheckingSession] = useState(true); // Track the initial session-status request.
  const [isSaving, setIsSaving] = useState(false); // Track whether a game save request is running.

  // Check whether the browser already has a valid administrator session.
  useEffect(function () { // Run the session check when the page first opens.
    async function checkSession() { // Create the asynchronous session-status request.
      try { // Start protected session loading.
        const response = await fetch("/api/session", { credentials: "same-origin" }); // Ask Cloudflare whether the secure admin cookie is valid.
        if (response.ok === true) { // Check whether the session endpoint responded successfully.
          const data = await response.json(); // Read the session response.
          if (data.authenticated === true) { // Check whether Cloudflare confirmed the administrator session.
            setIsAuthenticated(true); // Reveal the protected Add Game controls.
          } // Finish checking the authentication state.
        } // Finish checking the session response.
      } catch { // Handle local development before Pages Functions are available.
        setStatusMessage("Admin login becomes available after the Cloudflare backend is configured."); // Explain why local login may not work yet.
      } // Finish protected session loading.
      setIsCheckingSession(false); // Mark the initial session check as complete.
    } // Finish the session-status request.
    checkSession(); // Check the existing administrator session.
  }, []); // Run the session check only once.

  // Discard the old preview whenever its underlying form data changes.
  function invalidatePreview() { // Mark the current preview as outdated.
    formRevision.current += 1; // Increment the revision to cancel stale image preparation.
    setPreviewGame(null); // Require a fresh preview before saving.
    setStatusMessage(""); // Remove outdated form feedback.
  } // Finish invalidating the preview.

  // Toggle one genre in the checkbox picker.
  function handleGenreChange(event) { // Receive the selected checkbox.
    const genre = event.target.value; // Read its genre name.
    const selected = event.target.checked; // Read whether it was checked.
    invalidatePreview(); // Discard any preview of the old genre list.
    setFormData(function (current) { // Update only the genre array.
      if (selected) { // Check whether the genre was selected.
        return { ...current, genres: [...current.genres, genre] }; // Append the newly selected genre.
      } // Finish handling a checked genre.
      return { ...current, genres: current.genres.filter(function (name) { return name !== genre; }) }; // Remove an unchecked genre.
    }); // Finish updating the genre list.
  } // Finish the genre picker handler.

  // Read the chosen local cover file.
  function handleCoverFileChange(event) { // Receive the file picker event.
    if (formData.cover.trim() !== "") { // Prevent selecting a file while a URL is entered.
      event.target.value = ""; // Clear any file selected by an already-open picker.
      return; // Keep the entered URL as the only cover source.
    } // Finish checking the URL.
    invalidatePreview(); // Discard the old cover preview.
    setCoverFile(event.target.files[0] || null); // Store the selected file or reset to no file.
  } // Finish selecting a cover.

  // Clear the native file input and restore the URL option.
  function clearCoverFile() { // Reset the selected local image.
    invalidatePreview(); // Require a fresh preview.
    setCoverFile(null); // Restore the URL input.
    if (fileInputRef.current !== null) { // Check whether the native input is mounted.
      fileInputRef.current.value = ""; // Clear the browser's selected filename.
    } // Finish clearing the file input.
  } // Finish resetting the selected cover.

  // Update any text or select field in the game form.
  function handleFieldChange(event) { // Receive the changed form control.
    const fieldName = event.target.name; // Read the field name from the changed control.
    const fieldValue = event.target.value; // Read the new field value.
    if (fieldName === "cover" && coverFile !== null) { // Prevent URL entry while an uploaded file is selected.
      return; // Keep the selected file as the only cover source.
    } // Finish checking the cover source.
    invalidatePreview(); // Require a new preview after changing a field.
    setFormData(function (currentFormData) { // Update only the changed field.
      return { ...currentFormData, [fieldName]: fieldValue }; // Preserve all other form fields.
    }); // Finish updating the form.
  } // Finish the text and select field handler.

  // Update the administrator password field.
  function handlePasswordChange(event) { // Receive the password input change.
    setPassword(event.target.value); // Store the current password text.
  } // Finish the password field handler.

  // Update the favorite checkbox separately because it stores a boolean.
  function handleFavoriteChange(event) { // Receive the favorite checkbox change.
    const favoriteValue = event.target.checked; // Read whether the checkbox is currently selected.
    invalidatePreview(); // Discard the preview with the old favorite status.
    setFormData(function (currentFormData) { // Update the form using the latest stored values.
      return { // Return the complete updated form object.
        ...currentFormData, // Keep every form field that did not change.
        isFavorite: favoriteValue, // Store the new favorite boolean.
      }; // Finish returning the updated form object.
    }); // Finish updating the favorite field.
  } // Finish the favorite checkbox handler.

  // Submit the administrator password to the secure Cloudflare login endpoint.
  async function handleLogin(event) { // Receive the admin login form submission.
    event.preventDefault(); // Keep the browser from reloading the page.
    setStatusMessage("Signing in..."); // Tell the administrator that login is in progress.
    try { // Start protected login handling.
      const response = await fetch("/api/login", { // Send the password to the server-side login endpoint.
        method: "POST", // Use POST so the password is not placed in the URL.
        headers: { "Content-Type": "application/json" }, // Tell Cloudflare that the request body contains JSON.
        credentials: "same-origin", // Allow the secure session cookie to be stored by the browser.
        body: JSON.stringify({ password: password }), // Send only the entered administrator password.
      }); // Finish sending the login request.
      const data = await response.json(); // Read the login response.
      if (response.ok === false) { // Check whether Cloudflare rejected the login.
        setStatusMessage(data.message); // Display the server-provided login error.
        return; // Stop before revealing protected controls.
      } // Finish checking the login result.
      setPassword(""); // Clear the password field after successful login.
      setIsAuthenticated(true); // Reveal the protected Add Game controls.
      setStatusMessage("Admin login successful."); // Confirm that the secure session is active.
    } catch { // Handle a missing or unreachable Cloudflare backend.
      setStatusMessage("Unable to reach the admin login endpoint."); // Explain the connection problem.
    } // Finish protected login handling.
  } // Finish the administrator login handler.

  // End the current administrator session.
  async function handleLogout() { // Handle the admin logout button.
    try { // Start protected logout handling.
      await fetch("/api/logout", { method: "POST", credentials: "same-origin" }); // Ask Cloudflare to clear the secure session cookie.
    } catch { // Handle a network problem during logout.
      setStatusMessage("The local session was cleared, but the logout endpoint could not be reached."); // Explain the partial logout result.
    } // Finish protected logout handling.
    resetForm(); // Clear any selected files and invalidate pending previews.
    setIsAuthenticated(false); // Hide the protected Add Game controls.
    setPreviewGame(null); // Remove any private game preview.
    setStatusMessage("Logged out."); // Confirm the logout state.
  } // Finish the administrator logout handler.

  // Build a preview using the same shape as the public game data.
  async function handlePreview(event) { // Receive the Add Game form submission.
    event.preventDefault(); // Prevent a browser reload.
    if (isPreparing || isSaving) { // Check whether a request is already running.
      return; // Prevent duplicate actions.
    } // Finish checking the busy state.
    setPreviewGame(null); // Clear the old preview before validation.
    const revision = formRevision.current; // Remember this version of the form.
    if (formData.name.trim() === "" || formData.genres.length === 0) { // Require a name and at least one selected genre.
      setStatusMessage("Enter a game name and select at least one genre."); // Announce the validation error.
      return; // Stop before preparing invalid game data.
    } // Finish checking the required fields.
    let cover = formData.cover.trim(); // Start with the URL entered by the administrator.
    if (coverFile === null && isCoverUrl(cover) === false) { // Require a valid URL when no file is selected.
      setStatusMessage("Enter a valid cover image URL or choose an image file."); // Announce the missing or invalid cover.
      return; // Stop before building a preview without artwork.
    } // Finish checking the cover choice.
    setIsPreparing(true); // Prevent repeated preview actions during image preparation.
    try { // Prepare the selected image and build the preview.
      if (coverFile !== null) { // Check whether a local file was chosen.
        setStatusMessage("Preparing cover image..."); // Announce image preparation.
        cover = await prepareCoverImage(coverFile); // Compress the file into a small persistent JPEG.
      } else { // Check the entered URL when no file was selected.
        setStatusMessage("Checking cover image URL..."); // Announce validation progress.
        await validateCoverImageUrl(cover); // Require the browser to load a real image before previewing.
      } // Finish validating the selected cover source.
      if (revision !== formRevision.current) { // Check whether the form changed while preparing the image.
        return; // Ignore the outdated result.
      } // Finish checking the form revision.
      const newPreviewGame = { // Build the game object using the current validated form.
        name: formData.name.trim(), // Store the cleaned game title.
        platform: formData.platform, // Store the selected platform.
        genres: [...formData.genres], // Copy the selected genres into the preview.
        rating: Number(formData.rating), // Convert the rating into a number.
        timelineDate: getPlatformTimelineYear(formData.platform), // Derive the timeline year automatically.
        cover: cover, // Store the URL or compressed local cover.
        isFavorite: formData.isFavorite, // Store the selected favorite state.
      }; // Finish building the preview.
      setPreviewGame(newPreviewGame); // Display the validated game preview.
      setStatusMessage("Preview ready. Save the game when everything looks correct."); // Announce the next available action.
    } catch (error) { // Handle an unreadable or oversized image.
      if (revision === formRevision.current) { // Check that the error still belongs to the current form.
        setStatusMessage(error.message || "Unable to prepare the cover image."); // Announce the image preparation error.
      } // Finish checking the form revision.
    } finally { // Always reset the preparation state.
      setIsPreparing(false); // Enable previewing again.
    } // Finish preparing the preview.
  } // Finish the preview handler.

  // Permanently save the previewed game to Cloudflare D1.
  async function handleSaveGame() { // Handle the permanent game save action.
    if (previewGame === null) { // Check whether a validated preview exists.
      setStatusMessage("Preview the game before saving it."); // Explain the required step.
      return; // Stop before sending an empty save request.
    } // Finish checking for a preview.
    setIsSaving(true); // Disable repeated save attempts while the request runs.
    setStatusMessage("Saving game to Cloudflare D1..."); // Tell the administrator that saving is in progress.
    try { // Start protected D1 saving.
      const response = await fetch("/api/games", { // Send the validated game to the protected server endpoint.
        method: "POST", // Use POST to create the new D1 game row.
        headers: { "Content-Type": "application/json" }, // Tell Cloudflare that the body contains JSON.
        credentials: "same-origin", // Send the secure administrator session cookie.
        body: JSON.stringify(previewGame), // Send the validated game preview to Cloudflare.
      }); // Finish sending the D1 save request.
      const data = await response.json(); // Read the D1 save response.
      if (response.ok === false) { // Check whether the server rejected the save.
        setStatusMessage(data.message); // Display the server-provided save error.
        setIsSaving(false); // Allow another save attempt after the error.
        return; // Stop before clearing the form.
      } // Finish checking the save result.
      resetForm(); // Clear the form, file picker, and preview after saving.
      setStatusMessage("Game saved. It will now appear across the website."); // Confirm that D1 now contains the new game.
    } catch { // Handle a missing or unreachable game API.
      setStatusMessage("Unable to reach the Cloudflare game API."); // Explain the connection problem.
    } // Finish protected D1 saving.
    setIsSaving(false); // Re-enable the save button after the request finishes.
  } // Finish the permanent save handler.

  // Clear the current game form and preview.
  function resetForm() { // Reset the Add Game form.
    clearCoverFile(); // Clear the uploaded image and invalidate any pending preview.
    setFormData(emptyGameForm); // Restore every game field to its empty value.
    setPreviewGame(null); // Remove the current preview.
    setStatusMessage(""); // Clear the current status message.
  } // Finish the reset helper.

  return ( // Return the complete Add Game admin page.
    <main className="page-content add-game-page"> {/* Create the main Add Game page area. */}
      <section className="collection-hero"> {/* Introduce the protected admin page. */}
        <p className="eyebrow">Admin Only</p> {/* Mark this page as the private site-management area. */}
        <h2>Add Game</h2> {/* Display the page title. */}
        <p>Sign in as the administrator to add a game. Saved games are stored in Cloudflare D1 and are loaded across the public site.</p> {/* Explain the secure D1 workflow. */}
      </section> {/* Finish the Add Game introduction. */}
      {isCheckingSession === true && <section className="add-game-login-panel"><p>Checking admin session...</p></section>} {/* Show progress while Cloudflare checks the secure session cookie. */}
      {isCheckingSession === false && isAuthenticated === false && ( /* Show the login form only when no valid admin session exists. */
        <section className="add-game-login-panel"> {/* Hold the administrator login controls. */}
          <h3>Administrator Login</h3> {/* Label the private login area. */}
          <p>Enter the private password configured in Cloudflare.</p> {/* Explain where the password comes from. */}
          <form className="add-game-login-form" onSubmit={handleLogin}> {/* Create the administrator login form. */}
            <label className="add-game-field"> {/* Group the password label and field. */}
              <span>Password</span> {/* Label the administrator password field. */}
              <input type="password" value={password} onChange={handlePasswordChange} autoComplete="current-password" required /> {/* Let the administrator enter the private password. */}
            </label> {/* Finish the administrator password field. */}
            <button type="submit" className="add-game-primary-button">Sign In</button> {/* Submit the password to Cloudflare. */}
          </form> {/* Finish the administrator login form. */}
          <p className="add-game-status" aria-live="polite">{statusMessage}</p> {/* Display login feedback. */}
        </section> /* Finish the administrator login panel. */
      )} {/* Finish conditionally displaying the login panel. */}
      {isCheckingSession === false && isAuthenticated === true && ( /* Show protected controls only after successful authentication. */
        <section className="add-game-panel"> {/* Hold the protected Add Game form and preview together. */}
          <form className="add-game-form" onSubmit={handlePreview}> {/* Create the protected game-entry form. */}
            <div className="add-game-admin-bar"> {/* Group the admin-session label and logout action. */}
              <span>Administrator session active</span> {/* Confirm that the private session is active. */}
              <button type="button" className="add-game-secondary-button" onClick={handleLogout}>Log Out</button> {/* Let the administrator end the secure session. */}
            </div> {/* Finish the admin-session bar. */}
            <label className="add-game-field"> {/* Group the game title label and input. */}
              <span>Game Name</span> {/* Label the game title input. */}
              <input type="text" name="name" value={formData.name} onChange={handleFieldChange} required /> {/* Let the administrator enter the game title. */}
            </label> {/* Finish the game title field. */}
            <label className="add-game-field"> {/* Group the platform label and dropdown. */}
              <span>Platform</span> {/* Label the platform dropdown. */}
              <select name="platform" value={formData.platform} onChange={handleFieldChange}> {/* Keep added games on platforms supported by the current timeline layout. */}
                {platformNames.map(function (platformName) { /* Build one option for every supported timeline platform. */
                  return <option key={platformName} value={platformName}>{platformName}</option>; // Display the current platform option.
                })} {/* Finish building platform options. */}
              </select> {/* Finish the platform dropdown. */}
            </label> {/* Finish the platform field. */}
            <fieldset className="add-game-genres add-game-field-wide"> {/* Group the genre choices with an accessible legend. */}
              <legend>Genres</legend> {/* Label the complete checkbox group. */}
              <details className="genre-picker"> {/* Provide a native keyboard-accessible expandable picker. */}
                <summary>{formData.genres.length} selected · Choose genres</summary> {/* Announce the current selection count. */}
                <div className="genre-picker-options"> {/* Arrange the individually labeled checkboxes. */}
                  {genreOptions.map(function (genre) { /* Render every existing genre as a checkbox. */
                    return ( /* Return the current genre option. */
                      <label key={genre} className="genre-picker-option"> {/* Associate the genre name with its checkbox. */}
                        <input type="checkbox" value={genre} checked={formData.genres.includes(genre)} onChange={handleGenreChange} /> {/* Allow independent multi-selection. */}
                        <span>{genre}</span> {/* Display the readable genre name. */}
                      </label> /* Finish the genre option. */
                    ); // Finish returning the option.
                  })} {/* Finish rendering the genre choices. */}
                </div> {/* Finish the checkbox list. */}
              </details> {/* Finish the expandable genre picker. */}
              <p className="add-game-help" aria-live="polite">{formData.genres.join(", ") || "Select at least one genre."}</p> {/* Show all currently selected genres. */}
            </fieldset> {/* Finish the genre group. */}
            <label className="add-game-field"> {/* Group the rating label and dropdown. */}
              <span>My Personal Rating</span> {/* Label the personal rating dropdown. */}
              <select name="rating" value={formData.rating} onChange={handleFieldChange}> {/* Let the administrator select a rating out of five. */}
                <option value="5">5.0 / 5</option> {/* Offer the highest rating. */}
                <option value="4.5">4.5 / 5</option> {/* Offer a four-and-a-half rating. */}
                <option value="4">4.0 / 5</option> {/* Offer a four-star rating. */}
                <option value="3.5">3.5 / 5</option> {/* Offer a three-and-a-half rating. */}
                <option value="3">3.0 / 5</option> {/* Offer a three-star rating. */}
                <option value="2.5">2.5 / 5</option> {/* Offer a two-and-a-half rating. */}
                <option value="2">2.0 / 5</option> {/* Offer a two-star rating. */}
                <option value="1.5">1.5 / 5</option> {/* Offer a one-and-a-half rating. */}
                <option value="1">1.0 / 5</option> {/* Offer a one-star rating. */}
              </select> {/* Finish the rating dropdown. */}
            </label> {/* Finish the rating field. */}
            <fieldset className="add-game-cover-choice add-game-field-wide" aria-describedby="cover-help"> {/* Group the two alternative cover sources. */}
              <legend>Cover Image (required)</legend> {/* Explain that either cover source is required. */}
              <p id="cover-help" className="add-game-help">Enter a direct image URL (including WebP) or upload a JPG, PNG or WebP file (up to 10 MB). Clear the URL or remove the selected file to switch options.</p> {/* Explain the valid alternatives and file size. */}
              <label className="add-game-field"> {/* Associate the URL input with its visible label. */}
                <span>Cover Image URL</span> {/* Label the web image field. */}
                <input type="url" name="cover" value={formData.cover} onChange={handleFieldChange} placeholder="https://example.com/game-cover.webp" aria-describedby="cover-help" disabled={coverFile !== null} /> {/* Allow a URL when no local file is selected. */}
              </label> {/* Finish the URL field. */}
              <label className="add-game-field"> {/* Associate the native file picker with its visible label. */}
                <span>Upload Cover Image</span> {/* Label the local image upload. */}
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-describedby="cover-help" onChange={handleCoverFileChange} disabled={formData.cover.trim() !== ""} /> {/* Let the administrator select an image from the computer. */}
              </label> {/* Finish the file picker field. */}
              {coverFile !== null && <button type="button" className="add-game-secondary-button" onClick={clearCoverFile}>Remove File</button>} {/* Restore URL entry after removing the file. */}
            </fieldset> {/* Finish the cover source group. */}
            <label className="add-game-favorite-field"> {/* Group the favorite checkbox and its text. */}
              <input type="checkbox" checked={formData.isFavorite} onChange={handleFavoriteChange} /> {/* Let the administrator mark the game as a favorite. */}
              <span>Mark as Favorite Game</span> {/* Explain the favorite checkbox. */}
            </label> {/* Finish the favorite checkbox field. */}
            <div className="add-game-actions"> {/* Group the game form action buttons. */}
              <button type="submit" className="add-game-primary-button" disabled={isPreparing || isSaving}>Preview Game</button> {/* Validate the form and build the preview. */}
              <button type="button" className="add-game-secondary-button" onClick={resetForm}>Clear</button> {/* Reset the complete game form. */}
            </div> {/* Finish the game form actions. */}
            <p className="add-game-status" aria-live="polite">{statusMessage}</p> {/* Display game form feedback. */}
          </form> {/* Finish the protected Add Game form. */}
          <section className="add-game-preview"> {/* Display the current game preview beside the form. */}
            <h3>Game Preview</h3> {/* Label the preview section. */}
            {previewGame === null && <p className="add-game-preview-empty">Complete the form and select Preview Game to check the data before saving it.</p>} {/* Explain how to create a preview when no preview exists. */}
            {previewGame !== null && ( /* Display the preview only after the form has been validated. */
              <div className="add-game-preview-card"> {/* Create the game preview card. */}
                <img src={previewGame.cover} alt={previewGame.name + " cover"} /> {/* Display the entered game cover. */}
                <h4>{previewGame.name}</h4> {/* Display the entered game title. */}
                <p>{previewGame.platform} · {previewGame.timelineDate}</p> {/* Display the platform and its automatically derived year. */}
                <p>{previewGame.genres.join(" • ")}</p> {/* Display every entered genre. */}
                <p>★ {previewGame.rating.toFixed(1)} / 5</p> {/* Display the entered personal rating. */}
                <button type="button" className="add-game-primary-button" onClick={handleSaveGame} disabled={isSaving}>Save Game</button> {/* Permanently save the validated preview to Cloudflare D1. */}
              </div> /* Finish the game preview card. */
            )} {/* Finish conditionally displaying the game preview. */}
          </section> {/* Finish the Add Game preview. */}
        </section> /* Finish the protected Add Game panel. */
      )} {/* Finish conditionally displaying the protected controls. */}
    </main> /* Finish the Add Game page. */
  ); // Finish returning the Add Game page.
} // Finish the AddGamePage component.

export default AddGamePage; // Allow the router to display the Add Game page.
