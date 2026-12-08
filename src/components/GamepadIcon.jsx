// Display the selected filled controller icon in the shared website branding.
function GamepadIcon({ className }) { // Receive the class used to size the controller.
  return ( // Render the selected scalable SVG.
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" color="hsl(242, 73%, 46%)" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"> {/* Hide the decorative icon from assistive technology because adjacent text identifies the section. */}
      <path fill="currentColor" stroke="none" fillRule="evenodd" d="M15 8h18c7 0 11 7 12 15l1 10c.4 7-7 9-11 3l-5-7H18l-5 7C9 42 1.6 40 2 33l1-10C4 15 8 8 15 8ZM12 15v4H8v4h4v4h4v-4h4v-4h-4v-4Zm22 0a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm5 5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm-5 5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Zm-5-5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z" /> {/* Preserve the exact silhouette and button cutouts supplied by the administrator. */}
    </svg> /* Finish the decorative icon. */
  ); // Finish returning the icon.
} // Finish the component.

export default GamepadIcon; // Reuse the selected icon throughout the site.
