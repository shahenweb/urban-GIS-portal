/*
=====================================================
 GIS Portal v1.0.0
 Identify Tool
=====================================================
*/


let identifyActive = false;



L.Control.Identify = L.Control.extend({

    onAdd: function(map){


        let button = L.DomUtil.create(
            "button",
            "leaflet-bar leaflet-control leaflet-control-custom"
        );


        button.innerHTML = "ℹ";


        button.title = "Identify";


        button.style.width = "34px";
        button.style.height = "34px";
        button.style.background = "white";
        button.style.cursor = "pointer";
        button.style.fontSize = "20px";



        button.onclick = function(e){

            L.DomEvent.stopPropagation(e);


            identifyActive = !identifyActive;


            if(identifyActive){

                button.style.background="#3388ff";
                button.style.color="white";

            }

            else{

                button.style.background="white";
                button.style.color="black";

            }


        };


        return button;

    }

});



L.control.identify = function(opts){

    return new L.Control.Identify(opts);

}
function createIdentifyContent(feature, layerId){

    let properties = feature.properties;

    let config = LAYER_CONFIG[layerId];
    console.log("Layer ID:", layerId);
console.log(config);
    let html = `
        <div class="identify-box">

            <h4>${config.name}</h4>

            <hr>
    `;

    if(config.identifyFields){

        config.identifyFields.forEach(function(item){

            html += `
                <b>${item.label}:</b>
                ${properties[item.field] ?? "-"}
                <br><br>
            `;

        });

    }else{

        html += `
            اطلاعات Identify برای این لایه تعریف نشده است.
        `;

    }

    html += `
        </div>
    `;

    return html;

}