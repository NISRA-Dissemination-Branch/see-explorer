import { mapSelections } from "./mapSelections.js";
import { default_table, GEOG_PROPS } from "../config/config.js";

import {
    themes_menu,
    subjects_menu,
    names_menu,
    geo_menu,
    stats_menu
} from "./elements.js";

import { sortObject } from "./sortObject.js";


/*
 * TOPIC MENU
 *
 * subjects_menu is kept as the JavaScript variable name
 * for compatibility, but now represents Topic.
 */

export function fillTopicsMenu(structure, tables, search) {

    subjects_menu.replaceChildren();

    const selectedTheme =
        themes_menu.options[
            themes_menu.selectedIndex
        ].text;

    const topics =
        structure[selectedTheme].topics;

    const topicNames =
        Object.keys(topics);


    for (let i = 0; i < topicNames.length; i++) {

        const option =
            document.createElement("option");

        option.value =
            topicNames[i];

        option.textContent =
            topicNames[i];

        subjects_menu.appendChild(option);
    }


    /*
     * Default to the first Topic.
     */

    let selectedTopic =
        topicNames[0];


    /*
     * On initial load use the default table.
     */

    if (
        window.location.search === "" &&
        tables[default_table]
    ) {
        selectedTopic =
            tables[default_table].topic;
    }


    /*
     * If the URL specifies a table,
     * use that table's Topic.
     */

    for (let i = 0; i < search.length; i++) {

        if (search[i].includes("table=")) {

            const searchSplit =
                search[i].split("=");

            const matrix =
                searchSplit[1];

            if (tables[matrix]) {
                selectedTopic =
                    tables[matrix].topic;
            }

            break;
        }
    }


    subjects_menu.value =
        selectedTopic;
}


/*
 * TABLE MENU
 */

export function fillNamesMenu(
    structure,
    tables,
    search
) {

    names_menu.replaceChildren();


    const selectedTheme =
        themes_menu.options[
            themes_menu.selectedIndex
        ].text;


    const selectedTopic =
        subjects_menu.options[
            subjects_menu.selectedIndex
        ].text;


    const tableStructure =
        structure[selectedTheme]
            .topics[selectedTopic]
            .tables;


    const names =
        Object.keys(tableStructure);


    for (let i = 0; i < names.length; i++) {

        const option =
            document.createElement("option");

        option.value =
            names[i].replaceAll(" ", "-");

        option.textContent =
            names[i];

        names_menu.appendChild(option);
    }


    let selectedName =
        names[0].replaceAll(" ", "-");


    /*
     * Use default table when there is no query string.
     */

    if (
        window.location.search === "" &&
        tables[default_table]
    ) {

        selectedName =
            tables[default_table]
                .name
                .replaceAll(" ", "-");
    }


    /*
     * Use table from URL when supplied.
     */

    for (let i = 0; i < search.length; i++) {

        if (search[i].includes("table=")) {

            const searchSplit =
                search[i].split("=");

            const matrix =
                searchSplit[1];

            if (tables[matrix]) {

                selectedName =
                    tables[matrix]
                        .name
                        .replaceAll(" ", "-");
            }

            break;
        }
    }


    names_menu.value =
        selectedName;
}


/*
 * GEOGRAPHY MENU
 */

export function fillGeoMenu(
    structure,
    tables,
    search
) {

    geo_menu.replaceChildren();


    const selectedTheme =
        themes_menu.options[
            themes_menu.selectedIndex
        ].text;


    const selectedTopic =
        subjects_menu.options[
            subjects_menu.selectedIndex
        ].text;


    const names =
        structure[selectedTheme]
            .topics[selectedTopic]
            .tables;


    let geos;

    let geo_types = {};


    /*
     * Find matrix/matrices belonging to
     * the selected displayed table.
     */

    for (
        let i = 0;
        i < Object.keys(names).length;
        i++
    ) {

        if (
            Object.keys(names)[i]
                .replaceAll(" ", "-")
            === names_menu.value
        ) {

            geos =
                Object.values(names)[i];
        }
    }


    /*
     * Safety check.
     */

    if (!geos) {
        console.error(
            "No Data Portal table found for selected table."
        );

        return;
    }


    let num_options = 0;


    /*
     * Determine geography type for each matrix.
     */

    for (
        let i = 0;
        i < geos.length;
        i++
    ) {

        let categories =
            Object.keys(
                tables[geos[i]].categories
            );


        categories =
            categories.filter(
                x =>
                    ![
                        "STATISTIC",
                        tables[geos[i]].time
                    ].includes(x)
            );


        if (geos[i] === "C21003NI") {

            categories =
                categories.filter(
                    x => x !== "NI"
                );
        }


        for (
            let j = 0;
            j < categories.length;
            j++
        ) {

            if (
                !Object.keys(geo_types)
                    .includes(categories[j])
            ) {

                geo_types[categories[j]] =
                    [geos[i]];

                break;

            } else {

                geo_types[categories[j]]
                    .push(geos[i]);

                break;
            }
        }
    }


    geo_types =
        sortObject(geo_types);


    /*
     * Create geography dropdown options.
     */

    for (
        let i = 0;
        i < Object.keys(geo_types).length;
        i++
    ) {

        const geo_type =
            Object.keys(geo_types)[i];


        if (
            geo_types[geo_type].length === 1
        ) {

            const option =
                document.createElement("option");


            option.value =
                geo_types[geo_type][0];


            option.text =
                GEOG_PROPS[geo_type]?.label
                ??
                tables[
                    geo_types[geo_type][0]
                ].categories[
                    geo_type
                ]?.label
                ??
                geo_type;


            num_options += 1;

            geo_menu.appendChild(option);

        } else {

            for (
                let j = 0;
                j < geo_types[geo_type].length;
                j++
            ) {

                const option =
                    document.createElement("option");


                const matrix =
                    geo_types[geo_type][j];


                option.value =
                    matrix;


                const categories =
                    tables[matrix].categories;


                let category_names =
                    Object.keys(categories);


                category_names =
                    category_names.filter(
                        x =>
                            ![
                                "STATISTIC",
                                geo_type,
                                tables[matrix].time
                            ].includes(x)
                    );


                if (
                    category_names.length === 0
                ) {

                    category_names.push(
                        tables[matrix].time
                    );
                }


                let category_string = "";


                for (
                    let k = 0;
                    k < category_names.length;
                    k++
                ) {

                    if (k === 0) {

                        category_string +=
                            categories[
                                category_names[k]
                            ].label;

                    } else if (
                        k ===
                        category_names.length - 1
                    ) {

                        category_string +=
                            ` and ${
                                categories[
                                    category_names[k]
                                ].label
                            }`;

                    } else {

                        category_string +=
                            `, ${
                                categories[
                                    category_names[k]
                                ].label
                            }`;
                    }
                }


                const geoLabel =
                    GEOG_PROPS[
                        geo_type
                    ]?.label
                    ??
                    tables[
                        matrix
                    ].categories[
                        geo_type
                    ]?.label
                    ??
                    geo_type;


                option.text =
                    `${geoLabel} by ${category_string}`;


                num_options += 1;

                geo_menu.appendChild(option);
            }
        }
    }


    /*
     * Only display Geography selector when
     * more than one option exists.
     */

    if (num_options > 1) {

        geo_menu.parentElement
            .classList.add("d-block");

        geo_menu.parentElement
            .classList.remove("d-none");

    } else {

        geo_menu.parentElement
            .classList.add("d-none");

        geo_menu.parentElement
            .classList.remove("d-block");
    }


    /*
     * Select correct matrix.
     */

    let selected_geo;


    if (window.location.search === "") {

        selected_geo =
            default_table;
    }


    for (
        let i = 0;
        i < search.length;
        i++
    ) {

        if (
            search[i].includes("table=")
        ) {

            const search_split =
                search[i].split("=");

            selected_geo =
                search_split[1];

            break;
        }
    }


    /*
     * If the requested/default table isn't part
     * of this selection, use the first matrix.
     */

    const availableGeos =
        Array.from(
            geo_menu.options
        ).map(
            option => option.value
        );


    if (
        !selected_geo ||
        !availableGeos.includes(
            selected_geo
        )
    ) {

        selected_geo =
            availableGeos[0];
    }


    geo_menu.value =
        selected_geo;
}


/*
 * STATISTIC MENU
 */

export function fillStatMenu(
    tables,
    search
) {

    stats_menu.replaceChildren();


    if (
        !geo_menu.value ||
        !tables[geo_menu.value]
    ) {

        console.error(
            "No table selected for statistic menu."
        );

        return;
    }


    const statistics =
        tables[
            geo_menu.value
        ].statistics;


    const num_stats =
        Object.keys(
            statistics
        ).length;


    if (num_stats > 1) {

        stats_menu.parentElement
            .classList.add("d-block");

        stats_menu.parentElement
            .classList.remove("d-none");

    } else {

        stats_menu.parentElement
            .classList.add("d-none");

        stats_menu.parentElement
            .classList.remove("d-block");
    }


    for (
        let i = 0;
        i < num_stats;
        i++
    ) {

        const option =
            document.createElement("option");


        option.value =
            Object.keys(
                statistics
            )[i];


        option.textContent =
            Object.values(
                statistics
            )[i];


        stats_menu.appendChild(
            option
        );
    }


    let selected_stat =
        Object.keys(
            statistics
        )[0];


    for (
        let i = 0;
        i < search.length;
        i++
    ) {

        if (
            search[i].includes("stat=")
        ) {

            const search_split =
                search[i].split("=");

            selected_stat =
                search_split[1];

            break;
        }
    }


    stats_menu.value =
        selected_stat;


    /*
     * Existing mapping behaviour remains unchanged.
     */

    mapSelections(
        Object.keys(
            tables[
                geo_menu.value
            ].categories
        ),
        tables
    );
}