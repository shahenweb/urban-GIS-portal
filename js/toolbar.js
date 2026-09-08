/*
=====================================================
 GIS Portal
 Toolbar Manager
=====================================================
*/

document.addEventListener("DOMContentLoaded", function () {
    const basemapOptions = document.querySelectorAll(".basemap-option");

    basemapOptions.forEach(function (option) {
        option.addEventListener("click", function (event) {
            event.stopPropagation();
            changeBasemap(this.dataset.map);

            const basemapMenu = document.getElementById("basemap-menu");
            if (basemapMenu) basemapMenu.style.display = "none";
        });
    });

    const homeButton = document.querySelector(".toolbar-left .tool-button");
    if (homeButton) {
        homeButton.addEventListener("click", function () {
            if (map) map.setView(GIS_CONFIG.map.center, GIS_CONFIG.map.zoom);
        });
    }
});
