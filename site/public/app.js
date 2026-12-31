(function () {
  "use strict";

  // Copy checksum button in the download section.
  var copyButton = document.querySelector("[data-copy-hash]");
  if (copyButton) {
    var label = copyButton.querySelector("span");
    var hash = copyButton.getAttribute("data-copy-hash") || "";
    copyButton.addEventListener("click", function () {
      var done = function () {
        if (!label) return;
        var old = label.textContent;
        label.textContent = "Copied";
        window.setTimeout(function () {
          label.textContent = old;
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(hash).then(done, done);
        return;
      }
      var field = document.createElement("textarea");
      field.value = hash;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.left = "-9999px";
      document.body.appendChild(field);
      field.select();
      try {
        document.execCommand("copy");
      } catch (error) {
        // Copy is a convenience only.
      }
      document.body.removeChild(field);
      done();
    });
  }

  // Reveal sections as they scroll into view.
  var reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = document.querySelectorAll("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    items.forEach(function (item) {
      item.classList.add("is-visible");
    });
  } else {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    items.forEach(function (item) {
      observer.observe(item);
    });
  }

  // Accent swatches in the hero mockup are a small visual toggle.
  var frame = document.querySelector("[data-app-frame]");
  var swatches = document.querySelectorAll("[data-accent]");
  swatches.forEach(function (swatch) {
    swatch.addEventListener("click", function () {
      swatches.forEach(function (item) {
        item.classList.remove("is-active");
      });
      swatch.classList.add("is-active");
      if (frame) {
        frame.setAttribute("data-accent", swatch.getAttribute("data-accent"));
      }
    });
  });
})();
