import { flushSync } from "react-dom"; // Commit a zoom change before measuring the canvas again.
import { useCallback, useLayoutEffect, useEffect, useRef, useState } from "react"; // Import React tools used by the timeline interaction hook.

// Keep every zoom setting together so class names, scales, and labels cannot get out of sync.
const zoomLevels = [ // Start the complete zoom configuration.
  { className: "timeline-zoom-30", scale: 0.3, label: "30%" }, // Store the thirty percent zoom level.
  { className: "timeline-zoom-50", scale: 0.5, label: "50%" }, // Store the fifty percent zoom level.
  { className: "timeline-zoom-70", scale: 0.7, label: "70%" }, // Store the seventy percent zoom level.
  { className: "timeline-zoom-85", scale: 0.85, label: "85%" }, // Store the eighty-five percent zoom level.
  { className: "timeline-zoom-100", scale: 1, label: "100%" }, // Store the normal zoom level.
  { className: "timeline-zoom-115", scale: 1.15, label: "115%" }, // Store the one hundred fifteen percent zoom level.
  { className: "timeline-zoom-130", scale: 1.3, label: "130%" }, // Store the one hundred thirty percent zoom level.
]; // Finish the complete zoom configuration.

const defaultZoomIndex = 4; // Start the timeline at one hundred percent zoom.
const dragThreshold = 6; // Require a small amount of movement before treating a press as a drag.

// Keep one numeric value inside a minimum and maximum range.
function clamp(value, minimum, maximum) { // Receive the value and its legal range.
  return Math.min(maximum, Math.max(minimum, value)); // Return the value limited to the legal range.
} // Finish the clamp helper.

// Move the viewport while keeping its scroll position inside the current canvas bounds.
function setViewportScroll(viewport, left, top) { // Receive the viewport and requested scroll position.
  const maximumLeft = Math.max(0, viewport.scrollWidth - viewport.clientWidth); // Calculate the farthest legal horizontal scroll position.
  const maximumTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight); // Calculate the farthest legal vertical scroll position.
  viewport.scrollLeft = clamp(left, 0, maximumLeft); // Apply a legal horizontal scroll position.
  viewport.scrollTop = clamp(top, 0, maximumTop); // Apply a legal vertical scroll position.
} // Finish the viewport scroll helper.

// Center the actual timeline content instead of a fixed canvas coordinate.
function centerViewport(viewport) { // Receive the visible scrolling area.
  const items = viewport.querySelectorAll(".platform-group, .timeline-main-line"); // Find all platform groups and the main timeline.
  if (items.length === 0) { // Check whether timeline content is available.
    return; // Leave scrolling unchanged until content exists.
  } // Finish checking for content.
  const rectangles = Array.from(items, function (item) { return item.getBoundingClientRect(); }); // Measure the actual content at the current zoom.
  const left = Math.min(...rectangles.map(function (rect) { return rect.left; })); // Find the left edge of the complete timeline.
  const right = Math.max(...rectangles.map(function (rect) { return rect.right; })); // Find the right edge of the complete timeline.
  const top = Math.min(...rectangles.map(function (rect) { return rect.top; })); // Find the highest platform.
  const bottom = Math.max(...rectangles.map(function (rect) { return rect.bottom; })); // Find the lowest platform.
  const bounds = viewport.getBoundingClientRect(); // Measure the visible viewport.
  const centerX = bounds.left + viewport.clientLeft + viewport.clientWidth / 2; // Find the viewport's horizontal center.
  const centerY = bounds.top + viewport.clientTop + viewport.clientHeight / 2; // Find the viewport's vertical center.
  const targetLeft = viewport.scrollLeft + (left + right) / 2 - centerX; // Align the timeline's horizontal midpoint with the viewport.
  const targetTop = viewport.scrollTop + (top + bottom) / 2 - centerY; // Align the timeline's vertical midpoint with the viewport.
  setViewportScroll(viewport, targetLeft, targetTop); // Apply the centered scroll position without changing zoom.
} // Finish the viewport centering helper.

// Keep all timeline movement and zoom behavior separate from timeline rendering.
function useTimelineControls() { // Create the reusable timeline interaction hook.
  const viewportRef = useRef(null); // Keep a reference to the scrollable timeline viewport.
  const dragState = useRef({ active: false, moved: false, captured: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 }); // Store drag values without rerendering the timeline.
  const zoomIndexRef = useRef(defaultZoomIndex); // Keep the current zoom available immediately inside browser event listeners.
  const [zoomIndex, setZoomIndex] = useState(defaultZoomIndex); // Store the current zoom so React updates the displayed timeline.
  const zoomLevel = zoomLevels[zoomIndex]; // Read the current class name, numeric scale, and label from one source.

  // Start the timeline centered on the same logical area used by the recenter button.
  useLayoutEffect(function () { // Center the viewport before the first browser paint.
    const viewport = viewportRef.current; // Read the current viewport element.
    if (viewport === null) { // Check whether the viewport exists.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the viewport.
    centerViewport(viewport); // Center the actual timeline before the first paint.
  }, []); // Keep the initial centering effect from repeating.

  // Change zoom while preserving one chosen screen point.
  const changeZoom = useCallback(function changeZoomAtPoint(nextIndex, clientX, clientY) { // Receive the requested zoom index and focus point.
    if (nextIndex < 0) { // Check whether the requested zoom is below thirty percent.
      return; // Keep the current zoom when the minimum has been reached.
    } // Finish checking the minimum zoom.
    if (nextIndex >= zoomLevels.length) { // Check whether the requested zoom is above one hundred thirty percent.
      return; // Keep the current zoom when the maximum has been reached.
    } // Finish checking the maximum zoom.
    if (nextIndex === zoomIndexRef.current) { // Check whether the requested zoom is already active.
      return; // Stop when no zoom change is needed.
    } // Finish checking the current zoom.
    const viewport = viewportRef.current; // Read the current timeline viewport.
    if (viewport === null) { // Check whether the viewport exists.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the viewport.
    const canvas = viewport.querySelector(".timeline-canvas"); // Find the transformed timeline content.
    if (canvas === null) { // Check whether the canvas has mounted.
      return; // Leave zoom unchanged when no canvas is available.
    } // Finish checking the canvas.
    const previousBounds = canvas.getBoundingClientRect(); // Read the actual painted canvas before changing zoom.
    const currentScale = zoomLevels[zoomIndexRef.current].scale; // Read the scale that matches the current DOM.
    const canvasX = (clientX - previousBounds.left) / currentScale; // Locate the logical point under the cursor horizontally.
    const canvasY = (clientY - previousBounds.top) / currentScale; // Locate the logical point under the cursor vertically.
    const nextScale = zoomLevels[nextIndex].scale; // Read the requested new scale.
    flushSync(function () { // Update the canvas and its scroll bounds together before another wheel event can run.
      zoomIndexRef.current = nextIndex; // Keep the browser event reference in sync with React.
      setZoomIndex(nextIndex); // Render the new scale immediately.
    }); // Finish the synchronous zoom update.
    const nextBounds = canvas.getBoundingClientRect(); // Measure the canvas after its new scale is applied.
    const targetLeft = viewport.scrollLeft + nextBounds.left + canvasX * nextScale - clientX; // Correct horizontal scrolling to preserve the cursor anchor.
    const targetTop = viewport.scrollTop + nextBounds.top + canvasY * nextScale - clientY; // Correct vertical scrolling to preserve the cursor anchor.
    setViewportScroll(viewport, targetLeft, targetTop); // Restore the anchored point before the browser paints.
  }, []); // Keep the zoom-change function stable for the native wheel listener.

  // Return the visible center of the timeline for zoom-button actions.
  function getViewportCenter() { // Calculate the center of the visible timeline viewport.
    const viewport = viewportRef.current; // Read the current timeline viewport.
    if (viewport === null) { // Check whether the viewport exists.
      return null; // Return no position when the viewport is unavailable.
    } // Finish checking the viewport.
    const bounds = viewport.getBoundingClientRect(); // Read the viewport position and size.
    const x = bounds.left + bounds.width / 2; // Calculate the horizontal screen center.
    const y = bounds.top + bounds.height / 2; // Calculate the vertical screen center.
    return { x: x, y: y }; // Return the visible center point.
  } // Finish the viewport center helper.

  // Increase zoom around the center of the visible timeline.
  function zoomIn() { // Handle the zoom-in button.
    const center = getViewportCenter(); // Find the visible center of the timeline.
    if (center === null) { // Check whether a center point was available.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the center point.
    changeZoom(zoomIndexRef.current + 1, center.x, center.y); // Move to the next larger zoom level around the viewport center.
  } // Finish the zoom-in helper.

  // Decrease zoom around the center of the visible timeline.
  function zoomOut() { // Handle the zoom-out button.
    const center = getViewportCenter(); // Find the visible center of the timeline.
    if (center === null) { // Check whether a center point was available.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the center point.
    changeZoom(zoomIndexRef.current - 1, center.x, center.y); // Move to the next smaller zoom level around the viewport center.
  } // Finish the zoom-out helper.

  // Return to the same logical canvas area at every zoom level.
  function recenterTimeline() { // Handle the timeline recenter button.
    const viewport = viewportRef.current; // Read the current timeline viewport.
    if (viewport === null) { // Check whether the viewport exists.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the viewport.
    centerViewport(viewport); // Center the full timeline at the current zoom.
  } // Finish the recenter helper.

  // Start tracking a possible drag without capturing normal game-card clicks.
  function handlePointerDown(event) { // Receive a pointer press from anywhere inside the timeline.
    if (event.button !== 0) { // Check whether the user pressed something other than the primary mouse button.
      return; // Ignore non-primary mouse buttons.
    } // Finish checking the mouse button.
    const viewport = viewportRef.current; // Read the current timeline viewport.
    if (viewport === null) { // Check whether the viewport exists.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the viewport.
    dragState.current.active = true; // Mark the pointer press as a possible drag.
    dragState.current.moved = false; // Reset the drag movement flag.
    dragState.current.captured = false; // Wait to capture the pointer until movement becomes a real drag.
    dragState.current.startX = event.clientX; // Save the starting horizontal pointer coordinate.
    dragState.current.startY = event.clientY; // Save the starting vertical pointer coordinate.
    dragState.current.scrollLeft = viewport.scrollLeft; // Save the starting horizontal scroll position.
    dragState.current.scrollTop = viewport.scrollTop; // Save the starting vertical scroll position.
  } // Finish the pointer-down handler.

  // Pan the canvas after pointer movement passes the drag threshold.
  function handlePointerMove(event) { // Receive pointer movement inside the timeline.
    const viewport = viewportRef.current; // Read the current timeline viewport.
    if (viewport === null) { // Check whether the viewport exists.
      return; // Stop when the viewport is unavailable.
    } // Finish checking the viewport.
    if (dragState.current.active === false) { // Check whether a pointer press is active.
      return; // Ignore movement without an active pointer press.
    } // Finish checking the active pointer state.
    const movedX = event.clientX - dragState.current.startX; // Measure horizontal movement from the press point.
    const movedY = event.clientY - dragState.current.startY; // Measure vertical movement from the press point.
    const horizontalDistance = Math.abs(movedX); // Convert horizontal movement into a positive distance.
    const verticalDistance = Math.abs(movedY); // Convert vertical movement into a positive distance.
    if (horizontalDistance > dragThreshold || verticalDistance > dragThreshold) { // Check whether movement is large enough to count as a drag.
      dragState.current.moved = true; // Remember that this pointer press became a drag.
    } // Finish checking the drag threshold.
    if (dragState.current.moved === false) { // Check whether the pointer is still behaving like a normal click.
      return; // Keep normal clicks from moving the timeline.
    } // Finish checking the drag state.
    if (dragState.current.captured === false) { // Check whether pointer capture still needs to begin.
      viewport.setPointerCapture(event.pointerId); // Keep receiving pointer movement after a real drag starts.
      dragState.current.captured = true; // Remember that pointer capture is active.
    } // Finish checking pointer capture.
    viewport.classList.add("timeline-viewport-dragging"); // Show the closed-hand cursor while the canvas is moving.
    setViewportScroll(viewport, dragState.current.scrollLeft - movedX, dragState.current.scrollTop - movedY); // Pan the timeline while keeping scrolling inside canvas bounds.
  } // Finish the pointer-move handler.

  // End a pointer interaction while preserving drag information long enough to suppress the following click.
  function handlePointerUp() { // Handle a normal pointer release.
    dragState.current.active = false; // Mark the pointer interaction as finished.
    dragState.current.captured = false; // Reset pointer capture state for the next interaction.
    if (viewportRef.current !== null) { // Check whether the viewport still exists.
      viewportRef.current.classList.remove("timeline-viewport-dragging"); // Restore the normal grab cursor.
    } // Finish checking the viewport.
    window.setTimeout(function () { // Clear stale drag state after the browser has had a chance to fire its click event.
      dragState.current.moved = false; // Prevent a cancelled or unusual drag from blocking a later click.
    }, 0); // Run immediately after the current browser event sequence finishes.
  } // Finish the pointer-up handler.

  // Cancel a pointer interaction without allowing stale drag state to affect a later click.
  function handlePointerCancel() { // Handle a browser-cancelled pointer interaction.
    dragState.current.active = false; // Mark the pointer interaction as finished.
    dragState.current.moved = false; // Clear drag movement immediately because no click should follow a cancelled pointer.
    dragState.current.captured = false; // Reset pointer capture state for the next interaction.
    if (viewportRef.current !== null) { // Check whether the viewport still exists.
      viewportRef.current.classList.remove("timeline-viewport-dragging"); // Restore the normal grab cursor.
    } // Finish checking the viewport.
  } // Finish the pointer-cancel handler.

  // Suppress card navigation only when the same pointer interaction actually dragged the canvas.
  function handleClickCapture(event) { // Receive clicks before child game cards handle them.
    if (dragState.current.moved === false) { // Check whether the pointer interaction stayed a normal click.
      return; // Allow normal game-card clicks to continue.
    } // Finish checking whether a drag occurred.
    event.preventDefault(); // Cancel the normal click action after a drag.
    event.stopPropagation(); // Keep the dragged game card from navigating.
    dragState.current.moved = false; // Reset the drag flag after suppressing the drag-generated click.
  } // Finish the click-capture handler.

  // Attach the native wheel listener while the timeline is mounted.
  useEffect(function () { // Set up timeline-specific browser listeners.
    const viewport = viewportRef.current; // Read the current timeline viewport.
    if (viewport === null) { // Check whether the viewport exists.
      return undefined; // Stop setup when the viewport is unavailable.
    } // Finish checking the viewport.

    // Consume wheel movement and convert it into pointer-centered zoom.
    function handleWheel(event) { // Receive a native wheel event from the timeline.
      if (event.ctrlKey || event.metaKey) { // Preserve browser and assistive magnification shortcuts.
        return; // Let the browser handle its own zoom gesture.
      } // Finish checking the modifier keys.
      event.preventDefault(); // Stop native scrolling while the pointer is over the timeline.
      if (event.deltaY < 0) { // Check whether the wheel moved upward.
        changeZoom(zoomIndexRef.current + 1, event.clientX, event.clientY); // Zoom inward around the exact mouse position.
        return; // Stop after processing the upward wheel movement.
      } // Finish checking upward wheel movement.
      if (event.deltaY > 0) { // Check whether the wheel moved downward.
        changeZoom(zoomIndexRef.current - 1, event.clientX, event.clientY); // Zoom outward around the exact mouse position.
      } // Finish checking downward wheel movement.
    } // Finish the native wheel handler.

    viewport.addEventListener("wheel", handleWheel, { passive: false }); // Attach a non-passive wheel listener so native scrolling can be prevented.

    return function () { // Remove native listeners when the timeline component unmounts.
      viewport.removeEventListener("wheel", handleWheel); // Remove the timeline wheel listener.
    }; // Finish the listener cleanup function.
  }, [changeZoom]); // Reuse the stable zoom function while keeping the browser listener setup correct.

  // Allow keyboard users to pan the focused timeline without interrupting buttons.
  function handleKeyDown(event) { // Receive keyboard input from the timeline viewport.
    if (event.target !== viewportRef.current) { // Check whether a child control has focus.
      return; // Preserve native keyboard activation on cards and buttons.
    } // Finish checking the focused element.
    const directions = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80], Space: [0, 0] }; // Define keyboard pan directions and prevent viewport Space scrolling.
    const movement = directions[event.code]; // Look up the requested keyboard movement.
    if (movement === undefined) { // Check whether the key belongs to the timeline controls.
      return; // Leave unrelated keys unchanged.
    } // Finish checking the key.
    event.preventDefault(); // Keep keyboard panning inside the timeline.
    const viewport = viewportRef.current; // Read the focused timeline viewport.
    setViewportScroll(viewport, viewport.scrollLeft + movement[0], viewport.scrollTop + movement[1]); // Move the canvas by the requested amount.
  } // Finish the keyboard handler.

  return { // Return the small public interface needed by the timeline component.
    handleKeyDown: handleKeyDown, // Let keyboard users pan the focused canvas.
    viewportRef: viewportRef, // Give TimelineCanvas access to the scrollable viewport reference.
    zoomClass: zoomLevel.className, // Give TimelineCanvas the CSS class for the active zoom level.
    zoomLabel: zoomLevel.label, // Give TimelineCanvas the visible label for the active zoom level.
    zoomIn: zoomIn, // Give TimelineCanvas the zoom-in button action.
    zoomOut: zoomOut, // Give TimelineCanvas the zoom-out button action.
    recenterTimeline: recenterTimeline, // Give TimelineCanvas the scale-aware recenter action.
    handlePointerDown: handlePointerDown, // Give TimelineCanvas the pointer-down drag handler.
    handlePointerMove: handlePointerMove, // Give TimelineCanvas the pointer-move drag handler.
    handlePointerUp: handlePointerUp, // Give TimelineCanvas the pointer-up drag handler.
    handlePointerCancel: handlePointerCancel, // Give TimelineCanvas the pointer-cancel drag handler.
    handleClickCapture: handleClickCapture, // Give TimelineCanvas the drag-generated click blocker.
  }; // Finish returning the timeline interaction interface.
} // Finish the timeline interaction hook.

export default useTimelineControls; // Allow TimelineCanvas to reuse the interaction behavior.
