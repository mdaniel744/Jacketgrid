import { type Product } from "../lib/model";
// The first line is the short buying guide, the second is the visible detail
// used for the gallery, search preview and close-up label.
const notes = [
  [
    "Zip the cuffs over a watch or close them for a close finish. A cream 27 sits just below the collar, with a larger number on the reverse.",
    "Double-snap collar and outlined 27",
  ],
  [
    "The extra room across the body makes the Gravel Line easy to layer. Look closely at the yoke for the fine curves of a rally route.",
    "Contour stitching on the leather yoke",
  ],
  [
    "Two narrow stripes run down one side of the leather front. For a close fit through the arms, compare the sleeve measurement with a jacket you already wear.",
    "Twin vertical stripes and low collar",
  ],
  [
    "The striped collar and pocket welts give this flight jacket its shape. A contrast compass sits across the zip from the small No. 8.",
    "Compass embroidery and striped ribbing",
  ],
  [
    "A checkerboard band wraps the chest and both sleeves. The ribbed hem draws the cotton twill in at the waist without the extra volume of a relaxed bomber.",
    "Check band and No. 51 chest motif",
  ],
  [
    "The wave rolls from one sleeve across the zip to the other. The sheen of the satin catches the light along each fold of the cropped body.",
    "Satin wave panel and 63 emblem",
  ],
  [
    "Wear the snaps open over a tee or close them up to the hood. Cream sleeves frame a small chest number and an oversized 27 above twin back chevrons.",
    "Raised 27 and metal snaps",
  ],
  [
    "A thin stripe crosses the snap placket between the compass and the 8. The regular cut leaves a little less room through the body than the No. 27 varsity.",
    "Compass, No. 8 and contrast snaps",
  ],
  [
    "The hood picks up the lightest stripe on the body. With room for a midlayer, this wool-blend varsity suits cooler evenings in the stands.",
    "Striped placket and hood edge",
  ],
  [
    "The No. 51 sits just above a chest-wide checker band. Wear it open over a plain tee to show the boxy shape and large front pockets.",
    "Contrast collar and checks",
  ],
  [
    "The corduroy changes shade as the ribs catch the light. A smooth panel carries the route graphic across the top of the chest.",
    "Fine contour lines and corduroy ribs",
  ],
  [
    "A rolling wave breaks up the straight, wide body. The shirt collar and contrasting seams give this denim layer a worn-in workwear look.",
    "Denim topstitching and wave design",
  ],
  [
    "Curved side panels run into the underarms. The roomy cut slips over a sweatshirt, and the shell packs down when the weather turns.",
    "High collar and curved ripstop panels",
  ],
  [
    "Twin stripes and the small 92 make the front easy to read. The narrow profile pairs with a lightweight base layer on breezy days.",
    "Offset stripes and covered zip",
  ],
  [
    "The checkerboard picks up the No. 51 racing theme without covering the whole shell. Tuck the hood into the collar when the wind drops.",
    "Checker pattern and raised neck",
  ],
  [
    "A contrasting wave runs across the cotton drill. The cropped work jacket shape keeps the front pockets within easy reach when seated.",
    "Work collar and chest pockets",
  ],
  [
    "The patch pockets sit just below a wide chevron. The straight body layers easily over a button-down, with a small 27 at the wrist.",
    "Chest chevron and utility pocket flaps",
  ],
  [
    "The narrow stripe runs from sleeve to sleeve across a clean front. The relaxed cut leaves space for an extra layer without a gathered waist.",
    "Compass stripe and stand collar",
  ],
  [
    "The chevron draws the eye up from the front pocket to the small 27. The brushed inner face is designed to sit comfortably over a tee.",
    "Chest number and color-block chevron",
  ],
  [
    "A short checker band wraps the upper arms above the elbows. The dropped seam gives the sleeves more volume without adding length at the waist.",
    "Checkerboard sleeve panel",
  ],
  [
    "The wave cuts across the front in two tones. French terry keeps this pullover lighter in feel than the brushed fleece options.",
    "Wave panel and overlapping hood",
  ],
  [
    "Wear the mesh jersey loose over a tee. The chest stripe lines up with the sleeve bands and the larger 8 faces the crowd behind you.",
    "V-neck and contrast bands",
  ],
  [
    "Contour lines trace the whole front around a small 16. The shallow neckline keeps the patterned jersey close at the collar.",
    "Topographic print and No. 16",
  ],
  [
    "Full sleeves carry the same stripe rhythm as the Night Relay jackets. Narrow cuffs let the jersey sit neatly under a shell.",
    "No. 92 and long striped sleeves",
  ],
  [
    "A checker band stretches across the chest with a small 51 above it. The regular cotton jersey cut works tucked in or loose.",
    "Chest band and racing number",
  ],
  [
    "A curling wave fills the wide front. Heavy cotton jersey holds the square silhouette, with a deeper sleeve than a regular crew tee.",
    "Wave motif and ribbed crew neck",
  ],
  [
    "Look for the eight beside the compass line. The straight hem falls neatly over jeans and the small chest pocket breaks up the stripe.",
    "Compass stripe and patch pocket",
  ],
  [
    "Fine route lines cover the piqué body while the collar and cuffs stay solid. Leave the top button open for a glimpse of the contrasting placket.",
    "Contour pattern and polo collar",
  ],
  [
    "Paired vertical stripes lengthen the front of the fitted GT9. Check the flat chest width if you usually wear a relaxed polo.",
    "Slim collar and parallel stripes",
  ],
  [
    "A bold chevron crosses the button front below a small 27. The ribbed collar gives the paddock shirt a sharper outline than the crew tee.",
    "Collar trim and chest chevron",
  ],
  [
    "The brim carries the wave forward from the crown. Adjust the strap at the back for a closer fit without bending the front embroidery.",
    "Wave stitching along the brim",
  ],
  [
    "A pair of stripes turns down the front panel and across the peak. The shallow, flat face leaves the outlined 92 easy to read.",
    "Five-panel seams and number patch",
  ],
  [
    "Subtle contour lines run across the crown and down to the curved peak. The soft construction slips into a day bag between outings.",
    "Embroidered route detail",
  ],
  [
    "A checker stripe runs between the carry handles. The 32-liter body has space for a change of clothes, with footwear kept separately at one end.",
    "Checkered pocket and carry handles",
  ],
  [
    "Wear the chevron pouch across the chest for quick ticket access. Its three-liter profile sits flat against a jacket while standing in a crowd.",
    "Chevron pocket and adjustable webbing",
  ],
  [
    "The No. 8 sits off center beside the compass stripe. An 18-liter main compartment takes a light layer, with smaller items kept in the front pocket.",
    "Front zip and narrow compass line",
  ],
  [
    "The two racing stripes run the length of the 12 cm loop. The folded end gives you something to grab without pulling on the split ring.",
    "Striped woven loop and ring attachment",
  ],
  [
    "The 4 cm enamel face puts an 8 beneath a small compass star. A metal rim outlines the disc and keeps the design easy to pick out by touch.",
    "Enamel number and raised rim",
  ],
  [
    "A narrow checker strip makes this 10 cm loop easy to spot among cables and loose change. The folded webbing lies flat in a pocket.",
    "Checkered weave and stitched tab",
  ],
  [
    "A wave curves around the lower body beneath the 63. The 450 ml vessel is the smallest in the range, with a narrower base for a comfortable grip.",
    "Curved wave graphic on the tapered base",
  ],
  [
    "The largest tumbler in the collection holds 600 ml. Trace the winding route lines across the textured body beneath a coordinating lid.",
    "Contour artwork and textured finish",
  ],
  [
    "Twin chevrons point down the front beneath the number patch. The clear top makes it easy to see how much is left in the 500 ml cup.",
    "Number patch and stacked chevrons",
  ],
];
export function enrich(p: Product) {
  const [intro, focus] = notes[Number(p.id.slice(-3)) - 1];
  p.intro = intro;
  p.meta = intro;
  p.seo = p.name + " | " + p.material;
  for (const [color, shots] of Object.entries(p.media)) {
    shots[0].alt = p.name + " in " + color + " · " + focus;
    shots[2].alt = focus + " on the " + color.toLowerCase() + " " + p.name;
  }
  if (p.category === "cap")
    p.care =
      "Loosen the strap and dab marks with a damp cloth. Reshape the crown and let it dry away from heat. Avoid soaking the brim.";
  if (p.category === "bag")
    p.care =
      "Empty both the main compartment and pockets. Wipe the lining and straps with a damp cloth, then leave the bag open to air dry.";
  if (p.category === "keyring")
    p.care =
      p.id === "T27-038"
        ? "Wipe the enamel with a soft cloth. Keep abrasive cleaners away from the raised rim."
        : "Blot the webbing with a damp cloth. Dry the metal ring and let the loop air dry before reattaching keys.";
  if (p.category === "jersey")
    p.care =
      "Turn inside out and separate from open zippers or hook-and-loop fasteners. Use a cool, gentle wash and air dry. Keep hot irons off the graphics.";
  if (p.category === "windbreaker")
    p.care =
      "Close the zip before washing. Follow the care label for the shell, skip fabric softener and hang dry away from radiators.";
  if (p.id === "T27-007")
    p.description =
      "The striped knit waistband sits at the hip and the angled pockets tuck under the cream welt trim. A relaxed cotton-blend body leaves room for a sweatshirt beneath the double-layer hood.";
  if (p.id === "T27-001")
    p.description =
      "A short stand collar fastens with two snaps above the full-length zip. Contrast stripes continue onto the sleeves, while the two zipped pockets keep small essentials close.";
  if (p.id === "T27-025")
    p.description =
      "The checker design continues the theme on the back. A ribbed crew neck sits flat under a jacket.";
  if (p.id === "T27-042")
    p.description =
      "A stainless steel body meets a removable lid. The contrast bands continue the Ember Works racing colors.";
}
