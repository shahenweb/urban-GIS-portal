/*
=====================================================
 GIS Portal
 Dynamic Layer Control
=====================================================
*/

function getLayerIcon(geometry) {
    if (geometry === "polygon") return "⬛";
    if (geometry === "line") return "➖";
    if (geometry === "point") return "●";
    return "🖼";
}

function getValidLayerBounds(layer) {
    if (!layer) return null;

    if (layer.getBounds) {
        const bounds = layer.getBounds();
        if (bounds && bounds.isValid && bounds.isValid()) return bounds;
    }

    if (layer.getLatLng) {
        const latLng = layer.getLatLng();
        if (latLng) return L.latLngBounds([latLng, latLng]);
    }

    if (layer.getLayers) {
        const bounds = L.latLngBounds([]);
        layer.getLayers().forEach(function (child) {
            const childBounds = getValidLayerBounds(child);
            if (childBounds && childBounds.isValid()) bounds.extend(childBounds);
        });
        if (bounds.isValid()) return bounds;
    }

    return null;
}

function initializeLayerControl() {
    const layerPanel = document.getElementById("layer-list");
    if (!layerPanel) return;

    layerPanel.innerHTML = "";

    Object.keys(LAYER_CONFIG)
        .sort(function (a, b) {
            return (LAYER_CONFIG[a].order || 0) - (LAYER_CONFIG[b].order || 0);
        })
        .forEach(function (id) {
            const config = LAYER_CONFIG[id];
            const layer = GIS_LAYERS[id];
            if (!layer) return;

            const div = document.createElement("div");
            div.className = "layer-item";
            div.dataset.layerId = id;

            div.innerHTML = `
                <div class="layer-header">
                    <label class="layer-row">
                        <input type="checkbox" class="layer-visibility" ${config.visible !== false ? "checked" : ""}>
                        <span>${getLayerIcon(config.geometry)} ${config.name}</span>
                    </label>
                    <div class="layer-actions">
                        <button type="button" class="zoom-layer" title="نمایش محدوده">🔍</button>
                        <button type="button" class="layer-expand" title="جزئیات">▼</button>
                    </div>
                </div>
                <div class="layer-details">
                    <div class="layer-info">نوع: ${config.geometry || config.type}</div>
                    <div class="opacity-label">شفافیت</div>
                    <input type="range" class="opacity-slider" min="0" max="100" value="${Math.round((config.opacity ?? 1) * 100)}">
                </div>
            `;

            const checkbox = div.querySelector(".layer-visibility");
            const slider = div.querySelector(".opacity-slider");
            const details = div.querySelector(".layer-details");
            const expandButton = div.querySelector(".layer-expand");
            const zoomButton = div.querySelector(".zoom-layer");
            const layerName = div.querySelector(".layer-row span");

            // کلیک روی خود ردیف لایه، Legend اختصاصی همان لایه را باز می‌کند.
            div.addEventListener("click", function (event) {
                const clickedControl = event.target.closest(
                    "input, button, .layer-actions, .opacity-slider"
                );

                if (clickedControl) return;

                if (typeof showLayerLegend === "function") {
                    showLayerLegend(id);
                }
            });

            // با کلیک روی نام لایه، مانند Google Earth به محدوده آن پرواز کن.
            if (layerName) {
                layerName.title = "برای رفتن به محدوده لایه کلیک کنید";
                layerName.addEventListener("click", function (event) {
                    event.preventDefault();
                    event.stopPropagation();

                    const bounds = getValidLayerBounds(layer);
                    if (!bounds) return;

                    if (typeof showLayerLegend === "function") {
                        showLayerLegend(id);
                    }

                    if (!map.hasLayer(layer)) layer.addTo(map);

                    if (map.flyToBounds) {
                        map.flyToBounds(bounds, {
                            padding: [35, 35],
                            maxZoom: config.maxZoom || 16,
                            duration: 2.2,
                            easeLinearity: 0.18
                        });
                    } else {
                        map.fitBounds(bounds, {
                            padding: [35, 35],
                            maxZoom: config.maxZoom || 16
                        });
                    }
                });
            }

            function updateLegendVisibility(visible) {
                const legend = document.getElementById("legend-" + id);
                if (legend) legend.style.display = visible ? "flex" : "none";
            }

            checkbox.addEventListener("change", function () {
                if (this.checked) {
                    layer.addTo(map);
                } else {
                    map.removeLayer(layer);
                }
                updateLegendVisibility(this.checked);
            });

            slider.addEventListener("input", function () {
                const opacity = Number(this.value) / 100;
                if (layer.setOpacity) {
                    layer.setOpacity(opacity);
                } else if (layer.eachLayer) {
                    layer.eachLayer(function (featureLayer) {
                        if (featureLayer.setStyle) {
                            // فقط دو ویژگی شفافیت تغییر می‌کنند؛
                            // استایل کامل عارضه دوباره بازنویسی نمی‌شود.
                            featureLayer.setStyle({
                                opacity:
                                    (featureLayer._gisOriginalOpacity ?? 1) * opacity,
                                fillOpacity:
                                    (featureLayer._gisOriginalFillOpacity ?? 0) * opacity
                            });
                        }
                    });
                }
            });

            zoomButton.addEventListener("click", function (event) {
                event.stopPropagation();
                const bounds = getValidLayerBounds(layer);

                if (typeof showLayerLegend === "function") {
                    showLayerLegend(id);
                }

                if (bounds) {
                    if (!map.hasLayer(layer)) layer.addTo(map);
                    if (map.flyToBounds) {
                        map.flyToBounds(bounds, {
                            padding: [30, 30],
                            maxZoom: config.maxZoom || 18,
                            duration: 1.8,
                            easeLinearity: 0.2
                        });
                    } else {
                        map.fitBounds(bounds, {
                            padding: [30, 30],
                            maxZoom: config.maxZoom || 18
                        });
                    }
                } else if (config.bounds) {
                    if (map.flyToBounds) {
                        map.flyToBounds(config.bounds, {
                            maxZoom: config.maxZoom || 18,
                            duration: 1.8,
                            easeLinearity: 0.2
                        });
                    } else {
                        map.fitBounds(config.bounds);
                        if (config.maxZoom) map.setZoom(config.maxZoom);
                    }
                } else {
                    console.warn(`محدوده قابل زوم برای لایه ${config.name} پیدا نشد`);
                }
            });

            expandButton.addEventListener("click", function (event) {
                event.stopPropagation();
                const isOpen = details.style.display === "block";
                details.style.display = isOpen ? "none" : "block";
                this.textContent = isOpen ? "▼" : "▲";
            });

            details.style.display = "none";
            layerPanel.appendChild(div);

            if (config.visible !== false) {
                layer.addTo(map);
            }
            updateLegendVisibility(config.visible !== false);
        });
}

function initializePanelInteractions() {
    const layerButton = document.getElementById("layer-toggle");
    const layerPanel = document.getElementById("layer-panel");
    const legendButton = document.getElementById("legend-toggle");
    const legendPanel = document.getElementById("legend-panel");
    const basemapButton = document.getElementById("basemap-button");
    const basemapMenu = document.getElementById("basemap-menu");
    const searchPanel = document.getElementById("search-panel");

    function closeAll(except) {
        [layerPanel, legendPanel, basemapMenu, searchPanel].forEach(function (element) {
            if (element && element !== except) {
                element.classList.remove("open");
                element.setAttribute("aria-hidden", "true");

                // بستن قطعی پنل، مخصوصاً در موبایل
                if (element === layerPanel || element === legendPanel) {
                    element.style.opacity = "0";
                    element.style.visibility = "hidden";
                    element.style.pointerEvents = "none";
                }

                if (element === basemapMenu) element.style.display = "none";
                if (element === searchPanel) element.classList.remove("active");
            }
        });
    }

    if (layerButton && layerPanel) {
        layerButton.addEventListener("click", function (event) {
            event.stopPropagation();
            const open = !layerPanel.classList.contains("open");
            closeAll(layerPanel);
            layerPanel.classList.toggle("open", open);

            if (open) {
                layerPanel.setAttribute("aria-hidden", "false");
                layerPanel.style.opacity = "1";
                layerPanel.style.visibility = "visible";
                layerPanel.style.pointerEvents = "auto";
            } else {
                layerPanel.setAttribute("aria-hidden", "true");
                layerPanel.style.opacity = "0";
                layerPanel.style.visibility = "hidden";
                layerPanel.style.pointerEvents = "none";
            }
        });
    }

    if (legendButton && legendPanel) {
        legendButton.addEventListener("click", function (event) {
            event.stopPropagation();

            if (typeof showAllLegend === "function") {
                showAllLegend();
            }

            const open = !legendPanel.classList.contains("open");
            closeAll(legendPanel);
            legendPanel.classList.toggle("open", open);

            if (open) {
                legendPanel.setAttribute("aria-hidden", "false");
                legendPanel.style.opacity = "1";
                legendPanel.style.visibility = "visible";
                legendPanel.style.pointerEvents = "auto";
            } else {
                legendPanel.setAttribute("aria-hidden", "true");
                legendPanel.style.opacity = "0";
                legendPanel.style.visibility = "hidden";
                legendPanel.style.pointerEvents = "none";
            }
        });
    }

    if (basemapButton && basemapMenu) {
        basemapButton.addEventListener("click", function (event) {
            event.stopPropagation();
            const open = basemapMenu.style.display !== "block";
            closeAll(basemapMenu);
            basemapMenu.style.display = open ? "block" : "none";
        });
    }

    function closeWhenOutside(event) {
        const clickedInsideControl = [layerButton, layerPanel, legendButton, legendPanel, basemapButton, basemapMenu, searchPanel]
            .some(function (element) { return element && element.contains(event.target); });
        if (!clickedInsideControl) closeAll(null);
    }

    // capture برای بستن پنل پیش از اجرای سایر رویدادها
    document.addEventListener("pointerdown", closeWhenOutside, true);
    document.addEventListener("click", closeWhenOutside, true);
    document.addEventListener("touchstart", closeWhenOutside, true);
    document.addEventListener("mousedown", closeWhenOutside, true);

    // کلیک مستقیم روی نقشه همیشه پنل‌های شناور را می‌بندد
    const mapElement = document.getElementById("map");
    if (mapElement) {
        mapElement.addEventListener("click", function () {
            closeAll(null);
        }, true);

        mapElement.addEventListener("touchstart", function () {
            closeAll(null);
        }, true);
    }

    if (typeof map !== "undefined" && map && map.on) {
        map.on("click", function () {
            closeAll(null);
        });
    }
}

document.addEventListener("DOMContentLoaded", initializePanelInteractions);
