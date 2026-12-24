/*
 * Keeps the page in proportion inside other apps' browsers (X above all), which do three
 * things a phone's own browser does not:
 *
 * 1. They change the page's height while it is open: X folds the post down over the page and
 *    back. Heights the layout is built from are read once into --sh and --lh, and change
 *    again only while the page is still at its top, or when the phone is turned.
 * 2. On Android they enlarge the letters to the phone's own text size but not the boxes
 *    around them. --tz says by how much (1 = not at all); titles, which are large already
 *    and drawn to fit their place, are divided by it. Everything meant for reading still grows.
 * 3. X lays its own bar over the bottom of the page. <html data-app="x"> lets the buttons
 *    pinned there scroll clear of it (.thumb-bar in globals.css).
 *
 * It runs before the first paint, so it is plain old JavaScript in a string. Without it the
 * CSS falls back to the browser's own units. GATE: IDEA-WP-22-22
 */
export const SCREEN_FIT = `(function(){
var r=document.documentElement,w=0,h=0;
function tall(css,text){var e=document.createElement("div");e.style.cssText="position:absolute;visibility:hidden;left:0;top:0;width:0;"+css;e.textContent=text||"";r.appendChild(e);var n=e.offsetHeight;r.removeChild(e);return n}
function fit(){
var iw=window.innerWidth,s=tall("height:100svh"),a=document.activeElement;
if(!iw||s<200)return;
if(iw===w&&(s===h||window.scrollY>8||(s<h&&a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))))return;
w=iw;h=s;
r.style.setProperty("--sh",s+"px");
r.style.setProperty("--lh",Math.max(s,tall("height:100lvh"))+"px");
}
try{
if(/Twitter/i.test(navigator.userAgent))r.setAttribute("data-app","x");
var z=tall("font:100px/1 sans-serif","x")/100;
if(z>1.02)r.style.setProperty("--tz",String(Math.min(z,2)));
fit();
window.addEventListener("resize",fit,{passive:true});
}catch(e){}
})()`;
