// PROTOTYPE, throwaway: two drawings that stand in for the image link of a character. One is tall and one is wide, as real links are.
const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Fimble Nackle, a gnome with a tall hat. 240 x 320. */
export const GNOME = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320" width="240" height="320">
<rect width="240" height="320" fill="#26345c"/><circle cx="186" cy="62" r="30" fill="#f3e3b0"/><circle cx="174" cy="55" r="27" fill="#26345c"/>
<g fill="#f3e3b0"><circle cx="30" cy="40" r="2.500"/><circle cx="62" cy="88" r="2"/><circle cx="214" cy="128" r="2.500"/><circle cx="26" cy="142" r="2"/><circle cx="92" cy="26" r="2"/></g>
<path d="M20 320c4-58 42-84 100-84s96 26 100 84z" fill="#5b3f8c"/><path d="M96 238h48l-8 82h-32z" fill="#46306e"/>
<path d="M62 168c-22-10-36-4-40 4 8 14 24 22 42 18zM178 168c22-10 36-4 40 4-8 14-24 22-42 18z" fill="#d99b72"/>
<ellipse cx="120" cy="176" rx="60" ry="56" fill="#e8b08a"/>
<path d="M62 188c4 62 28 104 58 116 30-12 54-54 58-116-14 14-34 18-58 18s-44-4-58-18z" fill="#f2efe6"/><path d="M92 226c4 30 14 52 28 66 14-14 24-36 28-66-8 8-18 12-28 12s-20-4-28-12z" fill="#dcd6c6"/>
<path d="M82 208c12-14 30-14 38-4 8-10 26-10 38 4-12 10-30 12-38 2-8 10-26 8-38-2z" fill="#fff"/>
<ellipse cx="120" cy="188" rx="15" ry="13" fill="#d98a66"/>
<circle cx="96" cy="164" r="6" fill="#2a2320"/><circle cx="144" cy="164" r="6" fill="#2a2320"/><circle cx="98" cy="162" r="2" fill="#fff"/><circle cx="146" cy="162" r="2" fill="#fff"/>
<g fill="none" stroke="#c79a3a" stroke-width="4"><circle cx="96" cy="164" r="16"/><circle cx="144" cy="164" r="16"/><path d="M112 162h16"/></g>
<path d="M50 140C84 122 156 122 190 140L150 62 168 20 118 38z" fill="#6f4fa8"/><path d="M168 20l-50 18-34 52c20-20 46-34 66-28z" fill="#8463bf"/>
<path d="M44 142c40-24 112-24 152 0l-4 14c-42-20-102-20-144 0z" fill="#c79a3a"/></svg>`);

/** Maren Ashgrove, a half-elf with leaves in the hair. 360 x 240. */
export const HALF_ELF = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" width="360" height="240">
<rect width="360" height="240" fill="#a9c79a"/><g fill="#6f9a68"><path d="M0 0h70l-16 240H0zM290 0h70v240h-50z"/></g><g fill="#547d52"><path d="M20 0h20l-6 240H14zM322 0h16l8 240h-14z"/></g>
<path d="M112 240c-14-60-10-160 68-166 78 6 82 106 68 166z" fill="#6b3a22"/>
<path d="M92 240c8-34 40-50 88-50s80 16 88 50z" fill="#3f6b45"/><path d="M158 168h44v32c-12 14-32 14-44 0z" fill="#b67a52"/>
<path d="M134 128c-12-10-24-14-32-12 2 16 14 28 34 30zM226 128c12-10 24-14 32-12-2 16-14 28-34 30z" fill="#c98b60"/>
<path d="M134 116c0-28 20-44 46-44s46 16 46 44c0 36-22 68-46 68s-46-32-46-68z" fill="#d79a6e"/>
<path d="M130 126c0-40 22-58 50-58s50 18 50 58c-10-26-30-36-62-38-12 8-30 18-38 38z" fill="#7d4528"/>
<g fill="#2d3a24"><ellipse cx="161" cy="128" rx="5" ry="6"/><ellipse cx="199" cy="128" rx="5" ry="6"/></g><g fill="none" stroke="#7d4528" stroke-width="3" stroke-linecap="round"><path d="M151 115q10-6 18-1M191 114q8-5 18 1"/></g>
<path d="M180 130l-5 18h9" fill="none" stroke="#b0754c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M167 161q13 9 26 0" fill="none" stroke="#8c3f33" stroke-width="4" stroke-linecap="round"/>
<g fill="#4f8a3f"><path d="M128 92c-14-10-16-26-8-34 12 4 18 18 8 34zM150 74c-10-14-6-28 4-34 10 10 8 24-4 34zM180 68c-8-14-4-28 6-34 8 12 6 26-6 34zM210 76c-2-16 8-28 20-28 2 14-6 24-20 28zM230 96c2-16 14-24 26-22 0 14-12 22-26 22z"/></g></svg>`);
