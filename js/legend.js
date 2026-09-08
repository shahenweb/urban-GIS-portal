/*
=====================================================
 GIS Portal
 Dynamic Legend Manager
=====================================================
*/

function initializeLegend() {
    const legendList = document.getElementById("legend-list");
    if (!legendList) return;

    legendList.innerHTML = "";

    Object.values(LAYER_CONFIG)
        .sort(function (a, b) {
            return (a.order || 0) - (b.order || 0);
        })
        .forEach(function (layer) {
            const div = document.createElement("div");
            div.className = "legend-item";
            div.id = "legend-" + layer.id;

            let symbol = "<span class=\"legend-symbol raster\"></span>";
            if (layer.legend === "polygon") symbol = `<span class="legend-symbol polygon" style="background:${layer.fillColor || layer.styleColor || "#3388ff"};border-color:${layer.styleColor || "#3388ff"}"></span>`;
            if (layer.legend === "line") symbol = `<span class="legend-symbol line" style="background:${layer.styleColor || "#ff6600"}"></span>`;
            if (layer.legend === "point") symbol = `<span class="legend-symbol point" style="background:${layer.styleColor || "#3388ff"}"></span>`;

            div.innerHTML = `${symbol}<span>${layer.name}</span>`;
            div.style.display = layer.visible === false ? "none" : "flex";
            legendList.appendChild(div);
        });
}
