// Classic (non-module) script: if the page's modules fail to start, show a help message
// instead of a blank screen. The page's own script sets window.__appStarted when it runs.
(function () {
  function show() {
    if (window.__appStarted || document.getElementById("loadHelp")) return;
    var local = location.protocol === "file:";
    var box = document.createElement("div");
    box.id = "loadHelp";
    box.className = "load-help";
    box.innerHTML = local
      ? "<b>THE PAGE COULD NOT START</b><p>This site must be opened through the local server, not by double-clicking the file.</p><p>In a terminal, run <code>python3 serve.py</code> inside the website_idea1_ascii folder, then open <code>http://localhost:8732/index.html</code></p>"
      : "<b>THE PAGE COULD NOT START</b><p>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>R</kbd> once to clear the old cached files.</p><p>After that, a normal refresh will always show your latest changes.</p>";
    document.body.appendChild(box);
  }
  // A module that fails to load fires an error on its <script> tag.
  window.addEventListener("error", function (e) {
    if (e.target && e.target.tagName === "SCRIPT") show();
  }, true);
  // Fallback for import errors that only show up in the console.
  window.addEventListener("load", function () {
    setTimeout(show, 2500);
  });
})();
