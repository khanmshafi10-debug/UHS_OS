/* UHS OS look and feel
 * - Material-style icons (24 px, filled; Material icon shapes are Apache-2.0)
 * - the UHS logo
 * - four wallpapers, each with its own Material You colour theme (light + dark)
 */
(function () {
  'use strict';

  const ICONS = {
    /* apps */
    terminal: '<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 14H4V8h16v10zm-2-1h-6v-2h6v2zM7.5 17l-1.41-1.41L8.67 13l-2.59-2.59L7.5 9l4 4-4 4z"/>',
    folder: '<path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/>',
    monitor: '<path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/>',
    timeline: '<path d="M3 4.5h10a1.5 1.5 0 0 1 0 3H3a1.5 1.5 0 0 1 0-3zm5 6h11a1.5 1.5 0 0 1 0 3H8a1.5 1.5 0 0 1 0-3zm-3 6h9a1.5 1.5 0 0 1 0 3H5a1.5 1.5 0 0 1 0-3z"/>',
    memory: '<path d="M15 9H9v6h6V9zm-2 4h-2v-2h2v2zm8-2V9h-2V7a2 2 0 0 0-2-2h-2V3h-2v2h-2V3H9v2H7a2 2 0 0 0-2 2v2H3v2h2v2H3v2h2v2a2 2 0 0 0 2 2h2v2h2v-2h2v2h2v-2h2a2 2 0 0 0 2-2v-2h2v-2h-2v-2h2zm-4 6H7V7h10v10z"/>',
    bank: '<path d="M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-4.5-9L2 6v2h19V6l-9.5-5z"/>',
    traffic: '<path d="M20 10h-3V8.86c1.72-.45 3-2 3-3.86h-3V4c0-.55-.45-1-1-1H8c-.55 0-1 .45-1 1v1H4c0 1.86 1.28 3.41 3 3.86V10H4c0 1.86 1.28 3.41 3 3.86V15H4c0 1.86 1.28 3.41 3 3.86V20c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-1.14c1.72-.45 3-2 3-3.86h-3v-1.14c1.72-.45 3-2 3-3.86zm-8 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm0-5a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm0-5a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/>',
    album: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5c-2.49 0-4.5-2.01-4.5-4.5S9.51 7.5 12 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5zm0-5.5c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/>',
    settings: '<path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>',
    note: '<path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>',
    calc: '<path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-5.97 4.06L14.09 6l1.41 1.41L16.91 6l1.06 1.06-1.41 1.41 1.41 1.41-1.06 1.06-1.41-1.4-1.41 1.41-1.06-1.06 1.41-1.41-1.41-1.42zM6.25 7.72h5v1.5h-5v-1.5zM11.5 16h-2v2H8v-2H6v-1.5h2v-2h1.5v2h2V16zm6.5 1.25h-5v-1.5h5v1.5zm0-2.5h-5v-1.5h5v1.5z"/>',
    clock: '<path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>',
    /* system */
    home: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
    back: '<path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>',
    chevron: '<path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>',
    search: '<path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
    apps: '<path d="M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z"/>',
    wifi: '<path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3a4.237 4.237 0 0 0-6 0zm-4-4l2 2a7.074 7.074 0 0 1 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/>',
    wifiOff: '<path d="M23 9l-2 2a12.7 12.7 0 0 0-8.4-3.7L10 4.7c4.7-.6 9.5.8 13 4.3zM2.1 3.4L.7 4.8l2.5 2.5A15.6 15.6 0 0 0 1 9l2 2c.7-.7 1.5-1.3 2.3-1.9l2.2 2.2A10 10 0 0 0 5 13l2 2a7.1 7.1 0 0 1 3-1.8l2.4 2.4A4.2 4.2 0 0 0 9 17l3 3 2.3-2.3 5.5 5.5 1.4-1.4L2.1 3.4z"/>',
    signal: '<path d="M2 22h20V2z"/>',
    bluetooth: '<path d="M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.29 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z"/>',
    airplane: '<path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>',
    flashlight: '<path d="M7 2h10v3H7zM7 6.5h10L15 10v12H9V10zm5 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>',
    moon: '<path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.39 5.39 0 0 1-4.4 2.26 5.4 5.4 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/>',
    dnd: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11H7v-2h10v2z"/>',
    battery: '<path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/>',
    saver: '<path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4zM15 14h-2v2h-2v-2H9v-2h2v-2h2v2h2v2z"/>',
    bolt: '<path d="M7 2v11h3v9l7-12h-4l4-8z"/>',
    bell: '<path d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>',
    lock: '<path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>',
    power: '<path d="M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42A6.92 6.92 0 0 1 19 12c0 3.87-3.13 7-7 7A6.995 6.995 0 0 1 7.58 6.58L6.17 5.17A8.932 8.932 0 0 0 3 12a9 9 0 0 0 18 0c0-2.74-1.23-5.18-3.17-6.83z"/>',
    restart: '<path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>',
    brightness: '<path d="M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6zm0-10c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
    storage: '<path d="M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z"/>',
    shield: '<path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>',
    phone: '<path d="M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z"/>',
    code: '<path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/>',
    devices: '<path d="M4 6h18V4H4c-1.1 0-2 .9-2 2v11H0v3h14v-3H4V6zm19 2h-6c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h6c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1zm-1 9h-4v-7h4v7z"/>',
    info: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>',
    warn: '<path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>',
    timer: '<path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61l1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a8.994 8.994 0 0 0 7.03-14.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>',
    edit: '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>',
    backspace: '<path d="M22 3H7c-.69 0-1.23.35-1.59.88L0 12l5.41 8.11c.36.53.9.89 1.59.89h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3 12.59L17.59 17 14 13.41 10.41 17 9 15.59 12.59 12 9 8.41 10.41 7 14 10.59 17.59 7 19 8.41 15.41 12 19 15.59z"/>',
    fingerprint: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6.2 5.2A9 9 0 0 1 17.8 5.2"/><path d="M3.8 9.3a9.6 9.6 0 0 1 16.4 0"/><path d="M8 20.4c-1.3-1.6-2.1-3.6-2.1-5.8A6.1 6.1 0 0 1 12 8.5a6.1 6.1 0 0 1 6.1 6.1"/><path d="M11.1 21.4c-1.7-1.4-2.7-3.5-2.7-5.8A3.6 3.6 0 0 1 12 12a3.6 3.6 0 0 1 3.6 3.6v.3a1.9 1.9 0 0 0 3.8 0"/><path d="M12 15.4c0 2.8 1.6 4.9 4.2 5.8"/></g>',
    /* actions used inside apps */
    file: '<path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13z"/>',
    plus: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>',
    newfolder: '<path d="M20 6h-8l-2-2H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z"/>',
    newfile: '<path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 14h-3v3h-2v-3H8v-2h3v-3h2v3h3v2zm-3-7V3.5L18.5 9H13z"/>',
    more: '<path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>',
    check: '<path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>',
    x: '<path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>',
    trash: '<path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>',
    step: '<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>',
    reset: '<path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>',
    flag: '<path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z"/>',
    /* store, media and games */
    camera: '<circle cx="12" cy="12" r="3.2"/><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/>',
    image: '<path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/>',
    bag: '<path d="M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6-2c1.1 0 2 .9 2 2h-4c0-1.1.9-2 2-2zm6 16H6V8h2v2c0 .55.45 1 1 1s1-.45 1-1V8h4v2c0 .55.45 1 1 1s1-.45 1-1V8h2v12z"/>',
    video: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>',
    music: '<path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>',
    brush: '<path d="M7 14c-1.66 0-3 1.34-3 3 0 1.31-1.16 2-2 2 .92 1.22 2.49 2 4 2 2.21 0 4-1.79 4-4 0-1.66-1.34-3-3-3zm13.71-9.37l-1.34-1.34a.996.996 0 0 0-1.41 0L9 12.25 11.75 15l8.96-8.96a.996.996 0 0 0 0-1.41z"/>',
    game: '<path d="M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
    hash: '<path d="M3 8h18v1.8H3zM3 14.2h18V16H3zM8 3h1.8v18H8zM14.2 3H16v18h-1.8z"/>',
    calendar: '<path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM9 14H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2zm-8 4H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2z"/>',
    download: '<path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>',
    undo: '<path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/>',
    prev: '<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>',
    addphoto: '<path d="M19 7v2.99s-1.99.01-2 0V7h-3s.01-1.99 0-2h3V2h2v3h3v2h-3zm-3 4V8h-3V5H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-8h-3zM5 19l3-4 2 3 3-4 4 5H5z"/>',
    flip: '<path d="M16 7h-1l-1-1h-4L9 7H8c-1.1 0-2 .9-2 2v6c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zm-4 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM8.57.51l4.48 4.48V2.04c4.72.47 8.48 4.23 8.95 8.95h2C23.34 3.96 15.36-1.48 8.57.51zm2.38 18.5c-4.72-.47-8.48-4.23-8.95-8.95H0c.66 7.03 8.64 12.47 15.43 10.48l-4.48-4.48v2.95z"/>',
    star: '<path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>',
    link: '<path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/>',
  };
  ICONS.cpu = ICONS.memory;
  ICONS.pulse = ICONS.monitor;

  /* UHS logo: white "UHS" on a teal disc */
  const LOGO_LETTERS = 'M13 23v10.5a5.5 5.5 0 0 0 11 0V23M29 23v18M38 23v18M29 32h9M52 25.5C50.8 23.9 49 23 46.8 23C43.8 23 41.5 24.8 41.5 27.4C41.5 30 43.6 31 46.7 31.8C49.9 32.6 52.3 33.8 52.3 36.7C52.3 39.5 49.8 41.5 46.7 41.5C44.3 41.5 42.3 40.5 41.1 38.7';
  const logo = (size, id) => '<svg viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14a3a1"/><stop offset="1" stop-color="#00505a"/></linearGradient></defs>' +
    '<circle cx="32" cy="32" r="31" fill="url(#' + id + ')"/><path d="' + LOGO_LETTERS + '" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- wallpapers (SVG, ids prefixed so several can be on screen) ---------- */
  function stars(n, seed) {
    let s = seed, out = '';
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < n; i++) out += '<circle cx="' + (r() * 400).toFixed(1) + '" cy="' + (r() * 480).toFixed(1) + '" r="' + (0.6 + r() * 1.4).toFixed(2) + '" fill="#fff" opacity="' + (0.35 + r() * 0.6).toFixed(2) + '"/>';
    return out;
  }
  const open = '<svg viewBox="0 0 400 860" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
  const WALLS = [
    {
      id: 'lagoon', name: 'Lagoon', theme: 'teal', ink: '#ecfffb', clockH: '#a5f3e7', clockM: '#ecfffb',
      svg: p => open + '<defs><linearGradient id="' + p + 'a" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#041f27"/><stop offset=".5" stop-color="#0a4750"/><stop offset="1" stop-color="#0f7470"/></linearGradient>' +
        '<radialGradient id="' + p + 'g" cx="300" cy="420" r="230" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8ff0de" stop-opacity=".5"/><stop offset="1" stop-color="#8ff0de" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="' + p + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6fd8c6"/><stop offset="1" stop-color="#2ba59a"/></linearGradient>' +
        '<linearGradient id="' + p + 'c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#21a196"/><stop offset="1" stop-color="#0c6667"/></linearGradient>' +
        '<linearGradient id="' + p + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d575c"/><stop offset="1" stop-color="#06343a"/></linearGradient></defs>' +
        '<rect width="400" height="860" fill="url(#' + p + 'a)"/><circle cx="300" cy="420" r="230" fill="url(#' + p + 'g)"/>' +
        '<path d="M-20 500C80 430 180 452 262 505S420 548 440 488V900H-20Z" fill="url(#' + p + 'b)" opacity=".9"/>' +
        '<path d="M-20 590C70 530 172 552 252 602S400 640 440 582V900H-20Z" fill="url(#' + p + 'c)"/>' +
        '<path d="M-20 680C92 632 202 652 282 694S410 724 440 672V900H-20Z" fill="url(#' + p + 'd)"/>' +
        '<path d="M-20 772C102 734 222 754 302 784S420 796 440 764V900H-20Z" fill="#04262c"/></svg>',
    },
    {
      id: 'sunset', name: 'Sunset', theme: 'coral', ink: '#3b1309', clockH: '#8a2a14', clockM: '#3b1309',
      svg: p => open + '<defs><linearGradient id="' + p + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9875"/><stop offset=".45" stop-color="#ffbf96"/><stop offset=".72" stop-color="#ffe2c4"/></linearGradient>' +
        '<radialGradient id="' + p + 'g" cx="262" cy="395" r="190" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff6e8" stop-opacity=".85"/><stop offset="1" stop-color="#fff6e8" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="' + p + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a2f38"/><stop offset="1" stop-color="#3a1220"/></linearGradient></defs>' +
        '<rect width="400" height="860" fill="url(#' + p + 'a)"/><circle cx="262" cy="395" r="190" fill="url(#' + p + 'g)"/><circle cx="262" cy="398" r="46" fill="#fff4e4"/>' +
        '<path d="M-10 540L60 470 120 515 190 440 260 520 330 465 410 530V900H-10Z" fill="#f2a38c"/>' +
        '<path d="M-10 585C60 545 120 560 180 580S300 540 410 575V900H-10Z" fill="#d6705f"/>' +
        '<path d="M-10 625C80 600 150 612 220 628S340 606 410 620V900H-10Z" fill="#a9463f"/>' +
        '<rect y="640" width="400" height="220" fill="url(#' + p + 's)"/></svg>',
    },
    {
      id: 'night', name: 'Night', theme: 'blue', ink: '#eef3ff', clockH: '#b9ceff', clockM: '#ffffff',
      svg: p => open + '<defs><linearGradient id="' + p + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040a1d"/><stop offset=".5" stop-color="#12245a"/><stop offset=".78" stop-color="#2d4d92"/></linearGradient>' +
        '<radialGradient id="' + p + 'g" cx="300" cy="380" r="140" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#cfdcff" stop-opacity=".4"/><stop offset="1" stop-color="#cfdcff" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="' + p + 'l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3570"/><stop offset="1" stop-color="#060f2a"/></linearGradient></defs>' +
        '<rect width="400" height="860" fill="url(#' + p + 'a)"/>' + stars(70, 7) + '<circle cx="300" cy="380" r="140" fill="url(#' + p + 'g)"/>' +
        '<circle cx="300" cy="380" r="36" fill="#f4f1e6"/><circle cx="289" cy="371" r="7" fill="#e3ddc9"/><circle cx="309" cy="391" r="5" fill="#e3ddc9"/><circle cx="311" cy="366" r="3.5" fill="#e3ddc9"/>' +
        '<path d="M-10 590L50 500 95 545 160 450 230 560 290 490 350 545 410 470V900H-10Z" fill="#2a4482"/>' +
        '<path d="M-10 620L70 545 130 595 200 530 270 600 340 550 410 600V900H-10Z" fill="#182c60"/>' +
        '<path d="M-10 655L90 610 170 640 250 600 330 645 410 625V900H-10Z" fill="#0d1b42"/>' +
        '<rect y="660" width="400" height="200" fill="url(#' + p + 'l)"/></svg>',
    },
    {
      id: 'meadow', name: 'Meadow', theme: 'green', ink: '#10283a', clockH: '#24572b', clockM: '#10283a',
      svg: p => open + '<defs><linearGradient id="' + p + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6ec"/><stop offset=".45" stop-color="#bfe6f4"/><stop offset=".7" stop-color="#eef9ef"/></linearGradient>' +
        '<radialGradient id="' + p + 'g" cx="300" cy="390" r="110" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffbe2" stop-opacity=".95"/><stop offset="1" stop-color="#fffbe2" stop-opacity="0"/></radialGradient></defs>' +
        '<rect width="400" height="860" fill="url(#' + p + 'a)"/><circle cx="300" cy="390" r="110" fill="url(#' + p + 'g)"/><circle cx="300" cy="390" r="30" fill="#fffdf0"/>' +
        '<g fill="#fff" opacity=".92"><ellipse cx="270" cy="150" rx="52" ry="18"/><ellipse cx="300" cy="138" rx="34" ry="20"/><ellipse cx="240" cy="142" rx="26" ry="15"/><ellipse cx="150" cy="300" rx="40" ry="13"/><ellipse cx="174" cy="291" rx="25" ry="14"/></g>' +
        '<path d="M-10 540C70 480 160 490 230 520S350 470 410 500V900H-10Z" fill="#b9dd8c"/>' +
        '<path d="M-10 600C80 545 170 560 250 590S360 545 410 565V900H-10Z" fill="#8ec35f"/>' +
        '<path d="M-10 660C100 615 190 632 270 655S370 625 410 640V900H-10Z" fill="#5f9c40"/>' +
        '<path d="M-10 730C110 700 210 712 290 728S380 712 410 722V900H-10Z" fill="#3c7431"/>' +
        '<path d="M160 900C170 830 220 800 240 760S250 700 232 670" fill="none" stroke="#e8dca8" stroke-width="10" stroke-linecap="round" opacity=".85"/>' +
        '<g><rect x="318" y="560" width="5" height="22" fill="#5a3d24"/><circle cx="320" cy="552" r="16" fill="#2f6b2e"/><rect x="62" y="600" width="5" height="20" fill="#5a3d24"/><circle cx="64" cy="592" r="14" fill="#2f6b2e"/><circle cx="350" cy="575" r="11" fill="#3f8238"/></g></svg>',
    },
  ];

  /* ---------- Material You themes: one per wallpaper ---------- */
  const T = (o) => o;
  const THEMES = {
    teal: {
      light: T({ primary: '#006a6a', 'on-primary': '#ffffff', 'primary-c': '#9cf1f0', 'on-primary-c': '#002020', 'secondary-c': '#cce8e7', 'on-secondary-c': '#051f1f', tertiary: '#4b607c',
        surface: '#f4fbfa', 'surf-low': '#eff5f4', 'surf-c': '#e9efee', 'surf-high': '#e3e9e9', 'surf-highest': '#dde4e3', 'on-surface': '#161d1d', 'on-surface-v': '#3f4948', outline: '#6f7979', 'outline-v': '#bec9c8', page: '#062b30', 'page-acc': '#80d5d4' }),
      dark: T({ primary: '#80d5d4', 'on-primary': '#003737', 'primary-c': '#004f4f', 'on-primary-c': '#9cf1f0', 'secondary-c': '#324b4b', 'on-secondary-c': '#cce8e7', tertiary: '#b3c8e8',
        surface: '#0e1514', 'surf-low': '#161d1d', 'surf-c': '#1a2121', 'surf-high': '#242b2b', 'surf-highest': '#2f3636', 'on-surface': '#dde4e3', 'on-surface-v': '#bec9c8', outline: '#889392', 'outline-v': '#3f4948', page: '#041d21', 'page-acc': '#80d5d4' }),
    },
    coral: {
      light: T({ primary: '#8f4c38', 'on-primary': '#ffffff', 'primary-c': '#ffdbd1', 'on-primary-c': '#3a0b01', 'secondary-c': '#ffdad2', 'on-secondary-c': '#2c150f', tertiary: '#6c5d2f',
        surface: '#fff8f6', 'surf-low': '#fff1ed', 'surf-c': '#fceae5', 'surf-high': '#f7e4e0', 'surf-highest': '#f1dfda', 'on-surface': '#231917', 'on-surface-v': '#53433f', outline: '#85736e', 'outline-v': '#d8c2bc', page: '#3a1a12', 'page-acc': '#ffb5a0' }),
      dark: T({ primary: '#ffb5a0', 'on-primary': '#561f0f', 'primary-c': '#723523', 'on-primary-c': '#ffdbd1', 'secondary-c': '#5d4037', 'on-secondary-c': '#ffdbd1', tertiary: '#d8c58d',
        surface: '#1a110f', 'surf-low': '#231917', 'surf-c': '#271d1b', 'surf-high': '#322825', 'surf-highest': '#3d3230', 'on-surface': '#f1dfda', 'on-surface-v': '#d8c2bc', outline: '#a08c87', 'outline-v': '#53433f', page: '#24100b', 'page-acc': '#ffb5a0' }),
    },
    blue: {
      light: T({ primary: '#415f91', 'on-primary': '#ffffff', 'primary-c': '#d6e3ff', 'on-primary-c': '#001b3e', 'secondary-c': '#dae2f9', 'on-secondary-c': '#131c2b', tertiary: '#705575',
        surface: '#f9f9ff', 'surf-low': '#f3f3fa', 'surf-c': '#ededf4', 'surf-high': '#e7e8ee', 'surf-highest': '#e2e2e9', 'on-surface': '#191c20', 'on-surface-v': '#44474e', outline: '#74777f', 'outline-v': '#c4c6d0', page: '#0b1631', 'page-acc': '#aac7ff' }),
      dark: T({ primary: '#aac7ff', 'on-primary': '#0a305f', 'primary-c': '#284777', 'on-primary-c': '#d6e3ff', 'secondary-c': '#3e4759', 'on-secondary-c': '#dae2f9', tertiary: '#ddbce0',
        surface: '#111318', 'surf-low': '#191c20', 'surf-c': '#1d2024', 'surf-high': '#282a2f', 'surf-highest': '#33353a', 'on-surface': '#e2e2e9', 'on-surface-v': '#c4c6d0', outline: '#8e9099', 'outline-v': '#44474e', page: '#070e1f', 'page-acc': '#aac7ff' }),
    },
    green: {
      light: T({ primary: '#4c662b', 'on-primary': '#ffffff', 'primary-c': '#cdeda3', 'on-primary-c': '#102000', 'secondary-c': '#dce7c8', 'on-secondary-c': '#131f0d', tertiary: '#386663',
        surface: '#f9faef', 'surf-low': '#f3f4e9', 'surf-c': '#eeefe3', 'surf-high': '#e8e9de', 'surf-highest': '#e2e3d8', 'on-surface': '#1a1c16', 'on-surface-v': '#44483d', outline: '#75796c', 'outline-v': '#c5c8ba', page: '#14230d', 'page-acc': '#b1d18a' }),
      dark: T({ primary: '#b1d18a', 'on-primary': '#1f3701', 'primary-c': '#354e16', 'on-primary-c': '#cdeda3', 'secondary-c': '#3f4a34', 'on-secondary-c': '#dce7c8', tertiary: '#a0d0cb',
        surface: '#12140e', 'surf-low': '#1a1c16', 'surf-c': '#1e201a', 'surf-high': '#282b24', 'surf-highest': '#33362e', 'on-surface': '#e2e3d8', 'on-surface-v': '#c5c8ba', outline: '#8f9285', 'outline-v': '#44483d', page: '#0c1608', 'page-acc': '#b1d18a' }),
    },
  };

  window.UI = { ICONS, WALLS, THEMES, logo, LOGO_LETTERS };
})();
