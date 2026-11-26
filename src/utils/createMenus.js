import { loadTables } from "./loadTables.js";
import { sortObject } from "./sortObject.js";
import { default_table, meta_name } from "../config/config.js";

import {
    fillTopicsMenu,
    fillNamesMenu,
    fillGeoMenu,
    fillStatMenu
} from "./fillMenus.js";

import {
    themes_menu,
    subjects_menu,
    products_menu,
    names_menu,
    geo_menu,
    stats_menu,
    SIDEBAR_OPEN_KEY,
    getSearch
} from "./elements.js";

import { refreshRoute } from "./refreshRoute.js";


let tables = {};
let _searchIndex = [];


export async function createMenus() {

    try {

        const data = await loadTables(meta_name);

        tables = data.tables;

    } catch (error) {

        console.error(
            "Failed to load tables:",
            error
        );

        return;
    }


    // -----------------------------------------
    // BUILD SEARCH INDEX
    // -----------------------------------------

    _searchIndex = Object.keys(tables).map(key => {

        const t = tables[key] || {};

        const name =
            (t.name || "").trim();

        return {

            key,

            name,

            nameLower:
                name.toLowerCase(),

            theme:
                t.theme || "",

            topic:
                t.topic || "",

            product:
                t.product || "",

            product_code:
                t.product_code || "",

            slug:
                name.replace(/\s+/g, "-")
        };
    });


    // -----------------------------------------
    // BUILD MENU STRUCTURE
    //
    // Theme
    //   Topic
    //     Table
    //       Matrix code(s)
    // -----------------------------------------

    let structure = {};


    for (
        const [matrix, t]
        of Object.entries(tables)
    ) {

        const theme =
            String(t.theme || "").trim();

        const topic =
            String(t.topic || "").trim();

        const table_name =
            String(
                t.name || matrix
            ).trim();


        // Skip tables missing Theme or Topic

        if (!theme || !topic) {

            console.warn(
                `Skipping ${matrix}: Theme or Topic missing`
            );

            continue;
        }


        // Create Theme

        structure[theme] ??= {
            topics: {}
        };


        // Create Topic

        structure[theme]
            .topics[topic] ??= {
                tables: {}
            };


        // Create Table

        const list = (
            structure[theme]
                .topics[topic]
                .tables[table_name] ??= []
        );


        // Add matrix code

        if (!list.includes(matrix)) {

            list.push(matrix);
        }
    }


    // Sort structure alphabetically

    structure =
        sortObject(structure);


    // -----------------------------------------
    // BUILD THEME MENU
    // -----------------------------------------

    themes_menu.replaceChildren();


    const themeNames =
        Object.keys(structure);


    for (
        let i = 0;
        i < themeNames.length;
        i++
    ) {

        const option =
            document.createElement(
                "option"
            );


        option.value =
            themeNames[i];


        option.textContent =
            themeNames[i];


        themes_menu.appendChild(
            option
        );
    }


    // -----------------------------------------
    // DETERMINE SELECTED TABLE
    // -----------------------------------------

    const search =
        getSearch();


    let selectedTable =
        default_table;


    for (
        let i = 0;
        i < search.length;
        i++
    ) {

        if (
            search[i].includes(
                "table="
            )
        ) {

            const searchSplit =
                search[i].split("=");


            selectedTable =
                searchSplit[1];


            break;
        }
    }


    // If configured default no longer exists,
    // use the first available table.

    if (
        !selectedTable ||
        !tables[selectedTable]
    ) {

        selectedTable =
            Object.keys(tables)[0];
    }


    if (!selectedTable) {

        console.error(
            "No tables available."
        );

        return;
    }


    // -----------------------------------------
    // SELECT THEME
    // -----------------------------------------

    let selectedTheme =
        tables[selectedTable].theme;


    if (
        !structure[selectedTheme]
    ) {

        selectedTheme =
            themeNames[0];
    }


    themes_menu.value =
        selectedTheme;


    // -----------------------------------------
    // BUILD TOPIC MENU
    // -----------------------------------------

    fillTopicsMenu(
        structure,
        tables,
        search
    );


    // -----------------------------------------
    // BUILD TABLE MENU
    // -----------------------------------------

    fillNamesMenu(
        structure,
        tables,
        search
    );


    // -----------------------------------------
    // BUILD GEOGRAPHY MENU
    // -----------------------------------------

    fillGeoMenu(
        structure,
        tables,
        search
    );


    // -----------------------------------------
    // BUILD STATISTIC MENU
    // -----------------------------------------

    fillStatMenu(
        tables,
        search
    );


    // -----------------------------------------
    // HIDE OLD PRODUCT / SUBTHEME MENU
    // -----------------------------------------

    if (products_menu) {

        const container =
            products_menu.parentElement;


        if (container) {

            container.classList.add(
                "d-none"
            );

            container.classList.remove(
                "d-block"
            );
        }
    }


    // -----------------------------------------
    // THEME CHANGED
    // -----------------------------------------

    themes_menu.onchange =
        async function () {

            localStorage.setItem(
                SIDEBAR_OPEN_KEY,
                "1"
            );


            const themeName =
                themes_menu.options[
                    themes_menu.selectedIndex
                ].text;


            const topics =
                structure[
                    themeName
                ].topics;


            const firstTopic =
                Object.keys(
                    topics
                )[0];


            const tableNames =
                topics[
                    firstTopic
                ].tables;


            const firstTableName =
                Object.keys(
                    tableNames
                )[0];


            const selectedMatrix =
                tableNames[
                    firstTableName
                ][0];


            window.history.pushState(
                {},
                "",
                `?table=${selectedMatrix}`
            );


            await refreshRoute();
        };


    // -----------------------------------------
    // TOPIC CHANGED
    //
    // subjects_menu now represents Topic
    // -----------------------------------------

    subjects_menu.onchange =
        async function () {

            localStorage.setItem(
                SIDEBAR_OPEN_KEY,
                "1"
            );


            const themeName =
                themes_menu.options[
                    themes_menu.selectedIndex
                ].text;


            const topicName =
                subjects_menu.options[
                    subjects_menu.selectedIndex
                ].text;


            const tableNames =
                structure[
                    themeName
                ]
                .topics[
                    topicName
                ]
                .tables;


            const firstTableName =
                Object.keys(
                    tableNames
                )[0];


            const selectedMatrix =
                tableNames[
                    firstTableName
                ][0];


            window.history.pushState(
                {},
                "",
                `?table=${selectedMatrix}`
            );


            await refreshRoute();
        };


    // -----------------------------------------
    // TABLE CHANGED
    // -----------------------------------------

    names_menu.onchange =
        async function () {

            localStorage.setItem(
                SIDEBAR_OPEN_KEY,
                "1"
            );


            const themeName =
                themes_menu.options[
                    themes_menu.selectedIndex
                ].text;


            const topicName =
                subjects_menu.options[
                    subjects_menu.selectedIndex
                ].text;


            const tableName =
                names_menu.options[
                    names_menu.selectedIndex
                ].text;


            const selectedMatrix =
                structure[
                    themeName
                ]
                .topics[
                    topicName
                ]
                .tables[
                    tableName
                ][0];


            window.history.pushState(
                {},
                "",
                `?table=${selectedMatrix}`
            );


            await refreshRoute();
        };


    // -----------------------------------------
    // GEOGRAPHY CHANGED
    // -----------------------------------------

    geo_menu.onchange =
        async function () {

            localStorage.setItem(
                SIDEBAR_OPEN_KEY,
                "1"
            );


            window.history.pushState(
                {},
                "",
                `?table=${geo_menu.value}`
            );


            await refreshRoute();
        };


    // -----------------------------------------
    // STATISTIC CHANGED
    // -----------------------------------------

    stats_menu.onchange =
        async function () {

            localStorage.setItem(
                SIDEBAR_OPEN_KEY,
                "1"
            );


            window.history.pushState(
                {},
                "",
                `?table=${geo_menu.value}&stat=${stats_menu.value}`
            );


            await refreshRoute();
        };
}


export function getSearchIndex() {

    return _searchIndex;
}