/*
=====================================================
 GIS Portal
 Main Script
=====================================================
*/

let map;

function initializeMap() {
    map = L.map("map").setView(GIS_CONFIG.map.center, GIS_CONFIG.map.zoom);

    L.control.identify({ position: "topleft" }).addTo(map);
    initializeBasemaps();
    basemapLayers.osm.addTo(map);

    L.control.scale({
        position: "bottomleft",
        metric: true,
        imperial: false
    }).addTo(map);

    const coordinateDisplay = document.getElementById("coordinate-display");
    map.on("mousemove", function (event) {
        if (coordinateDisplay) {
            coordinateDisplay.textContent =
                "Lat: " + event.latlng.lat.toFixed(6) +
                " | Lon: " + event.latlng.lng.toFixed(6);
        }
    });

    map.on("click", function (event) {
        if (typeof mapClickIdentify === "function") mapClickIdentify(event);
    });

    initializeLayers().then(function () {
        initializeLayerControl();
        initializeLegend();
    });
}

document.addEventListener("DOMContentLoaded", function () {
    initializeMap();
    window.setTimeout(function () {
        if (map) map.invalidateSize();
    }, 300);
});
