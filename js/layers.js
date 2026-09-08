/*
=====================================================
 GIS Portal
 Generic Layer Manager
=====================================================
*/

let GIS_LAYERS = {};

function getLayerStyle(id) {
    const config = LAYER_CONFIG[id] || {};
    const geometry = config.geometry;
    const configuredStyle = config.style || {};

    const defaults = geometry === "line"
        ? { color: config.styleColor || "#ff6600", weight: 2, opacity: 1 }
        : geometry === "polygon"
            ? {
                color: config.styleColor || "#3388ff",
                weight: 2,
                opacity: 1,
                fillColor: config.fillColor || config.styleColor || "#3388ff",
                fillOpacity: config.fillOpacity ?? 0.1
            }
            : {};

    return { ...defaults, ...configuredStyle };
}

function getFeatureStyle(id, feature) {
    const config = LAYER_CONFIG[id] || {};
    const baseStyle = getLayerStyle(id);

    // Optional per-feature style support. It is used only when the data
    // explicitly contains a style object and therefore does not overwrite
    // the configured/original layer appearance by default.
    if (config.useFeatureStyle && feature && feature.properties && feature.properties.style) {
        const featureStyle = feature.properties.style;
        if (typeof featureStyle === "object") {
            return { ...baseStyle, ...featureStyle };
        }
    }

    return { ...baseStyle };
}

function kmlColorToCss(value, fallback) {
    if (!value) return fallback;
    const color = String(value).trim().replace(/^#/, "");
    if (!/^[0-9a-f]{8}$/i.test(color) && !/^[0-9a-f]{6}$/i.test(color)) return fallback;

    // KML uses AABBGGRR, while CSS uses RRGGBB/rgba(R,G,B,A).
    if (color.length === 8) {
        const alpha = parseInt(color.slice(0, 2), 16) / 255;
        const blue = parseInt(color.slice(2, 4), 16);
        const green = parseInt(color.slice(4, 6), 16);
        const red = parseInt(color.slice(6, 8), 16);
        return `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`;
    }

    return `#${color.slice(4, 6)}${color.slice(2, 4)}${color.slice(0, 2)}`;
}

function readKmlStyles(kmlDocument) {
    const styles = {};

    kmlDocument.querySelectorAll("Style").forEach(function (styleElement) {
        const id = styleElement.getAttribute("id");
        if (!id) return;

        const line = styleElement.querySelector("LineStyle");
        const poly = styleElement.querySelector("PolyStyle");
        const icon = styleElement.querySelector("IconStyle");
        const style = {};

        if (line) {
            const lineColor = line.querySelector("color");
            const width = line.querySelector("width");
            if (lineColor) style.color = kmlColorToCss(lineColor.textContent, undefined);
            if (width && Number(width.textContent)) style.weight = Number(width.textContent);
        }
        if (poly) {
            const polyColor = poly.querySelector("color");
            const fill = poly.querySelector("fill");
            const outline = poly.querySelector("outline");
            if (polyColor) {
                style.fillColor = kmlColorToCss(polyColor.textContent, undefined);
                const raw = String(polyColor.textContent).trim().replace(/^#/, "");
                if (raw.length === 8) style.fillOpacity = parseInt(raw.slice(0, 2), 16) / 255;
            }
            if (fill && fill.textContent.trim() === "0") style.fillOpacity = 0;
            if (outline && outline.textContent.trim() === "0") style.opacity = 0;
        }
        if (icon) {
            const iconHref = icon.querySelector("href");
            const scale = icon.querySelector("scale");
            if (iconHref) style.iconUrl = iconHref.textContent.trim();
            if (scale && Number(scale.textContent)) style.iconScale = Number(scale.textContent);
        }
        styles[`#${id}`] = style;
    });

    kmlDocument.querySelectorAll("StyleMap").forEach(function (styleMap) {
        const id = styleMap.getAttribute("id");
        if (!id) return;
        const normal = Array.from(styleMap.querySelectorAll("Pair")).find(function (pair) {
            const key = pair.querySelector("key");
            return key && key.textContent.trim() === "normal";
        });
        const styleUrl = normal && normal.querySelector("styleUrl");
        if (styleUrl && styles[styleUrl.textContent.trim()]) styles[`#${id}`] = styles[styleUrl.textContent.trim()];
    });

    return styles;
}

function getKmlFeatureStyle(feature, styles, fallback) {
    const properties = feature && feature.properties;
    const styleUrl = properties && properties.styleUrl;
    const kmlStyle = styleUrl && styles[styleUrl];
    const inlineStyle = properties && properties.style;

    if (inlineStyle && typeof inlineStyle === "object") {
        return { ...fallback, ...inlineStyle };
    }
    return kmlStyle ? { ...fallback, ...kmlStyle } : { ...fallback };
}

function createKmlLayer(id, config, kmlText) {
    const parser = new DOMParser();
    const kmlDocument = parser.parseFromString(kmlText, "application/xml");
    const geojson = toGeoJSON.kml(kmlDocument);
    const layerStyle = getLayerStyle(id);
    const kmlStyles = readKmlStyles(kmlDocument);

    const layer = L.geoJSON(geojson, {
        style: function (feature) {
            return getKmlFeatureStyle(feature, kmlStyles, layerStyle);
        },
        pointToLayer: function (feature, latlng) {
            const featureStyle = getKmlFeatureStyle(feature, kmlStyles, layerStyle);
            return L.circleMarker(latlng, {
                radius: 6,
                ...featureStyle
            });
        },
        onEachFeature: function (feature, featureLayer) {
            featureLayer._gisBaseStyle = getKmlFeatureStyle(
                feature,
                kmlStyles,
                layerStyle
            );
            featureLayer._gisOriginalOpacity =
                featureLayer._gisBaseStyle.opacity ?? 1;
            featureLayer._gisOriginalFillOpacity =
                featureLayer._gisBaseStyle.fillOpacity ?? 0;
            onEachFeature(feature, featureLayer, id);
            if (feature.properties && feature.properties.name) {
                featureLayer.bindTooltip(String(feature.properties.name));
            }
        }
    });

    GIS_LAYERS[id] = layer;
    return Promise.resolve(layer);
}

function loadKmlOrKmz(id, config) {
    return fetch(config.source)
        .then(function (response) {
            if (!response.ok) throw new Error(`خطا در بارگذاری ${config.name}: ${response.status}`);
            return config.type === "kmz" ? response.arrayBuffer() : response.text();
        })
        .then(function (content) {
            if (config.type === "kml") return createKmlLayer(id, config, content);

            if (typeof JSZip === "undefined") {
                throw new Error("کتابخانه JSZip برای خواندن KMZ بارگذاری نشده است");
            }

            return JSZip.loadAsync(content)
                .then(function (zip) {
                    const kmlFileName = Object.keys(zip.files).find(function (name) {
                        return name.toLowerCase().endsWith(".kml");
                    });
                    if (!kmlFileName) throw new Error(`فایل KML در ${config.name} پیدا نشد`);
                    return zip.files[kmlFileName].async("text");
                })
                .then(function (kmlText) {
                    return createKmlLayer(id, config, kmlText);
                });
        });
}

function createLayer(id, config) {
    if (config.type === "geojson") {
        const layerStyle = getLayerStyle(id);

        GIS_LAYERS[id] = L.geoJSON(null, {
            style: function (feature) {
                return getFeatureStyle(id, feature);
            },
            pointToLayer: function (feature, latlng) {
                const pointStyle = getFeatureStyle(id, feature);
                return L.circleMarker(latlng, {
                    radius: pointStyle.radius || 6,
                    ...pointStyle
                });
            },
            onEachFeature: function (feature, layer) {
                layer._gisBaseStyle = getFeatureStyle(id, feature);
                layer._gisOriginalOpacity =
                    layer._gisBaseStyle.opacity ?? 1;
                layer._gisOriginalFillOpacity =
                    layer._gisBaseStyle.fillOpacity ?? 0;
                onEachFeature(feature, layer, id);
            }
        });

        return fetch(config.source)
            .then(function (response) {
                if (!response.ok) {
                    throw new Error(`خطا در بارگذاری ${config.name}: ${response.status}`);
                }
                return response.json();
            })
            .then(function (data) {
                GIS_LAYERS[id].addData(data);
                return GIS_LAYERS[id];
            })
            .catch(function (error) {
                console.error(error);
                GIS_LAYERS[id].loadError = true;
                return GIS_LAYERS[id];
            });
    }

    if (config.type === "tile") {
        GIS_LAYERS[id] = L.tileLayer(config.source, {
            minZoom: config.minZoom,
            maxZoom: config.maxZoom,
            opacity: config.opacity ?? 1,
            tms: config.tms === true,
            attribution: config.attribution || ""
        });
        return Promise.resolve(GIS_LAYERS[id]);
    }

    if (config.type === "kml" || config.type === "kmz") {
        return loadKmlOrKmz(id, config).catch(function (error) {
            console.error(error);
            GIS_LAYERS[id] = L.geoJSON(null);
            GIS_LAYERS[id].loadError = true;
            return GIS_LAYERS[id];
        });
    }

    if (config.type === "wms") {
        GIS_LAYERS[id] = L.tileLayer.wms(config.source, {
            layers: config.layer,
            format: config.format || "image/png",
            transparent: config.transparent !== false,
            version: config.version || "1.1.1",
            opacity: config.opacity ?? 1,
            zIndex: config.zIndex || 500,
            attribution: config.attribution || ""
        });
        return Promise.resolve(GIS_LAYERS[id]);
    }

    console.warn(`نوع لایه ناشناخته است: ${config.type}`);
    return Promise.resolve(null);
}

function initializeLayers() {
    const layerPromises = Object.keys(LAYER_CONFIG).map(function (id) {
        return createLayer(id, LAYER_CONFIG[id]);
    });
    return Promise.all(layerPromises);
}

function resetLayerStyle(layer, layerId) {
    if (!layer || !layer.setStyle) return;
    const baseStyle = layer._gisBaseStyle ||
        getFeatureStyle(layerId, layer.feature);

    layer.setStyle({
        ...baseStyle,
        opacity: layer.options.opacity ?? baseStyle.opacity ?? 1,
        fillOpacity: layer.options.fillOpacity ?? baseStyle.fillOpacity ?? 0
    });
}

let selectedLayer = null;

function onEachFeature(feature, layer, layerId) {
    layer.on("mouseover", function () {
        if (layer !== selectedLayer && layer.setStyle) {
            const baseStyle = layer._gisBaseStyle ||
                getFeatureStyle(layerId, feature);

            layer.setStyle({
                ...baseStyle,
                weight: (baseStyle.weight || 2) + 1,
                opacity: layer.options.opacity ?? baseStyle.opacity ?? 1,
                fillOpacity: layer.options.fillOpacity ?? baseStyle.fillOpacity ?? 0
            });
        }
    });

    layer.on("mouseout", function () {
        if (layer !== selectedLayer) {
            resetLayerStyle(layer, layerId);
        }
    });

    layer.on("click", function () {
        if (!identifyActive || !layer.setStyle) return;

        if (selectedLayer) {
            const oldLayerId = selectedLayer._gisLayerId;
            resetLayerStyle(selectedLayer, oldLayerId);
        }

        selectedLayer = layer;
        layer._gisLayerId = layerId;
        const selectedStyle = layer._gisBaseStyle ||
            getFeatureStyle(layerId, feature);

        layer.setStyle({
            ...selectedStyle,
            color: "red",
            weight: (selectedStyle.weight || 2) + 1,
            opacity: layer.options.opacity ?? selectedStyle.opacity ?? 1,
            fillOpacity: layer.options.fillOpacity ?? selectedStyle.fillOpacity ?? 0
        });

        const html = createIdentifyContent(feature, layerId);
        layer.bindPopup(html).openPopup();
    });
}
