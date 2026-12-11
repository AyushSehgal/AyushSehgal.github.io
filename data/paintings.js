/*
  PAINTINGS — add one object per piece. Copy an entry, change the values, save.

  title     (required) Name of the piece.
  date      (required) When you made it, as you'd say it, e.g. "May 2008".
  medium    (required) e.g. "watercolor", "acrylic".
  story     (optional) A line about the piece.
  image     (required) The image the site shows. Use a small, watermarked copy in
            images/paintings/ (about 640px on the long side), never the full-size original.
  large     (optional) A bigger watermarked copy (about 1600px) shown when someone clicks the
            painting. Falls back to image.
  original  (optional) Where the full-size original lives. Kept for your records; the site
            never loads it.
  featured  (optional) true = also shown on the home page.
*/
(function () {
  const CDN = "https://cdn.jsdelivr.net/gh/AyushSehgal/website_cdn@v0.0.2/gallery_images/compressed/";
  const p = (n, title, date, medium, story, featured) =>
    ({ title, date, medium, story: story || "", image: "images/paintings/" + n + ".webp", large: "images/paintings/large/" + n + ".webp", original: CDN + n + ".webp", featured: !!featured });

  window.PAINTINGS = [
    p("01", "Tri-Color Sunset", "May 2008", "watercolor", "I was 8 years old, hence the clear strokes."),
    p("02", "Dragonian Sketch", "February 2013", "pencil", "One of my early attempts at sketching."),
    p("03", "Ladoo", "July 2017", "watercolor", "My dog, Ladoo Sehgal."),
    p("04", "Snowy Mountain", "February 2011", "acrylic", "This piece started my love for landscapes.", true),
    p("05", "Country Sailboat", "July 2010", "watercolor"),
    p("06", "Fairy Tale River and Field", "November 2010", "watercolor"),
    p("07", "Blurred Lights", "October 2012", "acrylic"),
    p("08", "Coliseum", "March 2014", "acrylic", "", true),
    p("09", "Fire Woods", "February 2014", "acrylic", ""),
    p("10", "River Strokes", "December 2012", "acrylic"),
    p("11", "Sunsets...", "November 2010", "acrylic"),
    p("12", "Eccentric Flowers", "April 2010", "acrylic"),
    p("13", "Teak House", "January 2014", "acrylic", "", true),
    p("14", "Two Swans in a River of Color", "October 2011", "pencils and watercolor", "A play on color and monochrome."),
    p("15", "Single Color Sky", "May 2010", "acrylic"),
    p("16", "A Bridge", "November 2010", "watercolor and acrylic", "I like to think this is the same place as Fairy Tale River and Field, from a different angle."),
    p("17", "The Garden of Impression", "May 2010", "acrylic", "One of my first attempts at an impressionist painting, inspired by Claude Monet."),
    p("18", "Early Sunset", "January 2010", "watercolor", "One of my very first landscapes, of a view I really like."),
    p("19", "Smudge Tree", "October 2015", "acrylic"),
    p("20", "Straw Trees", "June 2009", "watercolor", "I made the trees with my breath, blowing on the watercolor and watching the strokes go."),
    p("21", "The End of the Tree", "April 2010", "watercolor", "Another early piece, hence the dramatic title."),
    p("22", "Mt. Fuji", "December 2010", "acrylic", "", true),
    p("23", "Kaleidoscope", "April 2010", "watercolor", "An early abstract piece."),
    p("24", "Sakura-Like", "March 2010", "acrylic"),
    p("25", "Curvy Paths", "November 2012", "acrylic", "", true),
    p("26", "Tri-Color Sunset 2.0", "August 2012", "acrylic"),
    p("27", "Never-Ending Road", "February 2012", "acrylic"),
    p("28", "Lighthouse", "May 2012", "acrylic", "A paint-by-numbers piece with a bit of my own twist."),
    p("29", "Somewhere in California", "June 2014", "acrylic", "Recreated from a photo I took on a drive on the outskirts of California."),
    p("30", "Peacock", "August 2008", "watercolor and patchwork", "The body of the bird is cut-up sheets of translucent paper."),
    p("31", "Coffee or Dessert?", "April 2014", "acrylic", "Another recreation."),
    p("32", "A Mix of It All", "May 2015", "acrylic", "My biggest piece, 1.5 m on the diagonal, mixing elements of my earlier work.")
  ];
})();
