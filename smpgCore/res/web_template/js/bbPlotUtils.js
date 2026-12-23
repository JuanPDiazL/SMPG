// This file contains utility functions and options for the plots

"use strict";

// The unit of every chart's values (rainfall), on the y axis and the value markers' labels
const CHART_VALUE_UNIT = 'mm';

function arrayMoreLess20(numbers) {
    return numbers.map(n => [n * (1 + .2), n, n * (1 - .2)]);
}
function getUpTo(places, index) {
    return Object.values(places).map(place => place[index]);
}
function genxs(dataIds, length, customxs = {}, defaultxs = 'data_xs') {
    const xs = ascendingArray(length);
    return Object.fromEntries(dataIds.map(id => [id, (id in customxs) ? customxs[id] : defaultxs]));
}
function extendScalar(value, length) {
    return new Array(length).fill(value);
}
function ascendingArray(n, offset=0) {
    const arr = [];
    for (let i = 0; i < n; i++) {
        arr.push(i + offset);
    }
    return arr;
}
// Each chart type's icon (a Material Icons name), see getSeriesIcon(); a line's is the default
const CHART_TYPE_ICONS = {
    'scatter': 'fiber_manual_record',
    'area-line-range': 'area_chart',
    'bar': 'bar_chart',
    'area': 'area_chart',
}

// Series' own icons, in place of their chart type's (see getSeriesIcon()): the end-of-season
// ranges, two dashes at the 33rd and 67th percentiles of the season totals
const SERIES_ICONS = {
    '(33, 67) Pctl.': 'remove',
    'E. (33, 67) Pctl.': 'remove',
    'E. w. Forecast (33, 67) Pctl.': 'remove',
}

/**
 * Returns a series' icon (a Material Icons name): its own (see SERIES_ICONS), a larger dot for the
 * year in view as a scatter series (its mark on the Percentiles charts, see yearInViewMark()), or
 * its chart type's (see CHART_TYPE_ICONS). It's its symbol in the legend (see getLegend()) and,
 * for a scatter series, the shape of its points (see SERIES_ICON_PATHS).
 * @param {string} id - The series' id.
 * @param {Object} chartTypes - The plot's series types, by id.
 * @returns {string} The icon's name.
 */
function getSeriesIcon(id, chartTypes) {
    if (id === yearInView && chartTypes[id] === 'scatter') { return 'circle'; }
    return SERIES_ICONS[id] ?? CHART_TYPE_ICONS[chartTypes[id]] ?? 'show_chart';
}

// The icons drawn as points (see getSeriesIcon() and BBPlot.raiseMarkers()): an SVG path on the
// icons' 24 x 24 grid, drawn as a square of size px (the dot as large as billboard.js's points,
// 16 of the 24 units; the larger dot as the table's markers, 20 of 24 units; the dash 14 x 2 px):
// the chart draws the shape the legend shows. A chart's SVG can't use the
// icon font: html2canvas draws it as an image, without the page's fonts, so icon text would
// export as its name
const SERIES_ICON_PATHS = {
    'fiber_manual_record': { path: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0z', size: 7.5 },
    'circle': { path: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0z', size: 12 },
    'remove': { path: 'M19 13H5v-2h14v2z', size: 24 },
}

function getLegend(title, color, data, chartTypes = {}, points = {}) {
    const chartType = getSeriesIcon(title, chartTypes);
    if (datasetProperties.selected_years.length > 10 
        && datasetProperties.selected_years.includes(title)) {
        return "";
    }
    // title is the series' id (its symbol above); the legend shows its name
    return `<span style='padding:2px; font-size:10.5px;'><span class="mi mi-button legend-icon" style="color:${color};">${chartType}</span> ${getDisplayName(title)}</span>`;
}

const globalBBChartDefaultOptions = {
    axis: {
        x: {
            // min: .5,
            // max: 35,
            label: {
                text: 'Time',
                position: 'outer-right',
            },
            tick: {
                rotate: -35,
                // autorotate: true,
                culling: { max: '13' },
                // multiline: false,
            },
            padding: {
                // left: 1,
                // right: 0,
            },
        },
        y: {
            // min: 0,
            label: {
                text: `Rainfall (${CHART_VALUE_UNIT})`,
                position: 'outer-top',
            },
            padding: {
                bottom: 10,
            },
        },
        // y2: {
        //     show: true,
        // },
    },
    grid: {
        x: {
            show: true,
            // lines: [
            //     {value: 4.5, text: 'Lable 4.5', position: 'start'},
            // ]
        },
        y: {
            show: true,
        },
    },
    tooltip: {
        order: 'desc',
        grouped: true,
        format: { value: function (value, ratio, id) { return Math.round(value); }, },
        position: function (data, width, height, element, pos) {
            // get root svg from element
            let svg = element;
            while (svg && svg.tagName !== 'svg') {
                svg = svg.parentElement;
            }
            // use d3 to get properties of root svg
            svg = d3.select(svg);
            const viewBox = svg.attr('viewBox').split(' ').map(Number);
            const svgRect = svg.node().getBoundingClientRect();
            // calculate final coordinates, in the window: the tooltip is fixed (see plots.css), so
            // it isn't cut off by its card
            const scaleX = svgRect.width / viewBox[2];
            const scaleY  = svgRect.height / viewBox[3];
            let left = svgRect.left + pos.xAxis * scaleX;
            let top = svgRect.top + pos.y * scaleY;
            // avoid out of bounds: flip to the other side of the pointer, then keep it in the window
            const margin = 4;
            const maxLeft = window.innerWidth - width - margin;
            const maxTop = window.innerHeight - height - margin;
            if (left > maxLeft) { left -= width; }
            if (top > maxTop) { top -= height; }
            left = Math.max(margin, Math.min(left, maxLeft));
            top = Math.max(margin, Math.min(top, maxTop));

            return {
                top: top,
                left: left
            };
        },
    },
    point: {
        show: true,
    },
    transition: {
        duration: false,
    },
    area: {
        front: false,
        zerobased: true,
    },
    padding: {
        mode: 'fit',
    },
    bar: {
        front: true,
    },
    resize: {
        auto: "viewBox",
    },
};
const chartColors = {
    'LTA': '#FF0000',
    // the LTA's red; told apart from it by its dashes (see chartClasses)
    'LTA (Sel. Yrs.)': '#FF0000',
    'LTA±20%': '#00AFE5',
    'Climatology Average': '#FF0000',
    'Ensemble Med.': '#000000',
    'Ensemble Med. w. Forecast': '#000000',
    'Current Season': '#0000FF',
    'Seasonal Accumulation': '#78ADD2',
    'Current Season Accumulation': '#0000FF',
    'Current Season Accumulation with Forecast': '#0000FF',
    'Forecast': '#FF00FF',
    'Forecast Accumulation': '#FF00FF',
    'Seasonal Accumulation to Present': '#7EA9FA',
    // the forecast's part of every season's bar, the current season's too
    'Seasonal Accumulation to Forecast': '#FF00FF',
    

    '67 Pctl.': '#00FF00',
    'D0: 31 Pctl.': '#FFFF00',
    'D1: 21 Pctl.': '#FCD37F',
    'D2: 11 Pctl.': '#FFAA00',
    'D3: 6 Pctl.': '#E60000',
    'D4: 3 Pctl.': '#730000',

    'LTA±St. Dev.': '#008000',
    // the normal range in the LTA's red, the scenarios' range in the Ens. line's black
    '(33, 67) Pctl.': '#FF0000',
    'E. LTA±St. Dev.': '#FFA500',
    'E. LTA w. Forecast±St. Dev.': '#FFA500',
    'E. (33, 67) Pctl.': '#000000',
    'E. w. Forecast (33, 67) Pctl.': '#000000',
}

// The tables' Sel. Yrs. values and header: dark red, as a table can't show the line's dashes
const SEL_YRS_TABLE_COLOR = '#A00000';

// Table cells' colors (see Table.update()), by row id (the statistic the row shows): one color
// for the row's values, or colors by column header; a column header ("Sel. Yrs.") takes its own
// entry. They're the matching chart series' colors, so a value has its line's color (the
// Sel. Yrs. ones excepted, see SEL_YRS_TABLE_COLOR)
const tableColors = {
    'Sel. Yrs.': SEL_YRS_TABLE_COLOR,
    'Clim.': chartColors['LTA'],
    'LTA': { 'Sel. Yrs.': SEL_YRS_TABLE_COLOR, 'Clim.': chartColors['LTA'] },
    'LTA up to Current Period': { 'Sel. Yrs.': SEL_YRS_TABLE_COLOR, 'Clim.': chartColors['LTA'] },
    'Total up to Current Period Pct. of Avg.': { 'Sel. Yrs.': SEL_YRS_TABLE_COLOR, 'Clim.': chartColors['LTA'] },
    'Current Accumulation to Present': chartColors['Current Season Accumulation'],
    'Current Accumulation to Forecast': chartColors['Forecast Accumulation'],
    'Start of Season': chartColors['Current Season'],
    // the median SOS line's red (see .avg-sos-marker in plots.css)
    'Start of Season of Avg.': '#FF0000',
}

// What clicking a table cell does (see Table.update()), by card type, then by row id like
// tableColors: one entry for the row's values, or entries by column header. Each entry names an
// action of TABLE_ACTIONS (widgetClasses.js) and its target: a chart series, and where on it (at,
// see the plot's markerIndexGetter: "current-period", where the table's value is read, the current
// period or the season's end without a current season; "forecast-end", the forecast's last point)
const tableActions = {
    'Seasonal Accumulations': {
        // the LTA at the current period, or at the season's end without a current season
        'LTA up to Current Period': {
            'Sel. Yrs.': { action: 'toggle-marker', series: 'LTA (Sel. Yrs.)', at: 'current-period' },
            'Clim.': { action: 'toggle-marker', series: 'LTA', at: 'current-period' },
        },
        'LTA': {
            'Sel. Yrs.': { action: 'toggle-marker', series: 'LTA (Sel. Yrs.)', at: 'current-period' },
            'Clim.': { action: 'toggle-marker', series: 'LTA', at: 'current-period' },
        },
        'Current Accumulation to Present': { action: 'toggle-marker', series: 'Current Season Accumulation', at: 'current-period' },
        'Current Accumulation to Forecast': { action: 'toggle-marker', series: 'Forecast Accumulation', at: 'forecast-end' },
    },
}

/**
 * Returns a table cell's entry in a set of definitions (tableColors, or a card type's
 * tableActions), or null. A header cell ("Sel. Yrs.") takes its own entry; a value takes its row
 * id's entry, or the entry under its column header when the row's entry is split by column.
 * @param {Object} definitions - The definitions, by row id (and column header).
 * @param {Array} row - The cell's row: its id, then its values; a header row's id is null.
 * @param {number} column - The cell's position in the row (0 is the label).
 * @param {Array|undefined} headerRow - The table's header row ([null, 'Sel. Yrs.', 'Clim.']).
 * @param {Function} isEntry - Whether a value of the definitions is an entry, not a split by column.
 * @returns {*} The entry, or null.
 */
function getTableCellDefinition(definitions, row, column, headerRow, isEntry) {
    if (!definitions || column === 0) { return null; }
    if (row[0] === null) {
        const entry = definitions[row[column]];
        return isEntry(entry) ? entry : null;
    }
    const entry = definitions[row[0]];
    if (isEntry(entry)) { return entry; }
    const columnEntry = entry?.[headerRow?.[column]];
    return isEntry(columnEntry) ? columnEntry : null;
}

/**
 * Returns a table cell's color from tableColors, or null (see getTableCellDefinition()).
 */
function getTableCellColor(row, column, headerRow) {
    return getTableCellDefinition(tableColors, row, column, headerRow, (entry) => typeof entry === "string");
}

/**
 * Returns a table cell's unit, its row's (see getDisplayUnit()), or null for a label or a header.
 */
function getTableCellUnit(row, column) {
    return column === 0 || row[0] === null ? null : getDisplayUnit(row[0]);
}

/**
 * Returns a table cell's action from a card type's tableActions, or null (see
 * getTableCellDefinition()).
 * @param {Object|null} actions - The card type's tableActions.
 */
function getTableCellAction(actions, row, column, headerRow) {
    return getTableCellDefinition(actions, row, column, headerRow, (entry) => typeof entry?.action === "string");
}

// Each series' line styles (see plots.css): a series given a class has bb-target-<class> on its
// group (see BBPlot.update())
const chartClasses = {
    'LTA': ['line-thick'],
    'LTA (Sel. Yrs.)': ['line-sel-yrs'],
    'Climatology Average': ['line-thick'],
    'Ensemble Med.': ['line-thick', 'line-dashed'],
    'Ensemble Med. w. Forecast': ['line-thick', 'line-dashed'],
    'Current Season Accumulation': ['line-thick'],
    'Current Season Accumulation with Forecast': ['line-thick'],
    'Forecast': ['line-thick'],
    'Forecast Accumulation': ['line-thick'],
}

// The years' colors: billboard.js's (billboard_modern.min.css), with a teal and a brown in place of
// its red and rose: red is the climatology's (LTA, normal range, drought lines), so a year, the
// year in view too, isn't taken for it
const BILLBOARD_DEFAULT_COLORS = [
    "#7ea9fa", "#ffcd1e", "#00a3a3", "#41c464", "#8d6e63",
    "#006bc2", "#2a7e41", "#f27c00", "#c159ff", "#bed017"
];
const plotColorCache = new Map();

/**
 * Returns a series' color, the same in every chart: its fixed color from chartColors, a year's
 * color from BILLBOARD_DEFAULT_COLORS (the selected years first, then the rest, in year order), or for any
 * other name a BILLBOARD_DEFAULT_COLORS color chosen from the name itself.
 * @param {string} name - The series' name, e.g. "LTA" or "1994-1995".
 * @returns {string} The color.
 */
function getPlotColor(name) {
    if (name in chartColors) { return chartColors[name]; }
    if (!plotColorCache.has(name)) {
        // the selected years are a list, or a number of similar years that differ per place
        const selected = Array.isArray(datasetProperties.selected_years) ? datasetProperties.selected_years : [];
        const years = [...selected, ...datasetProperties.year_ids.filter((year) => !selected.includes(year))];
        let index = years.indexOf(name);
        if (index < 0) {
            // not a year: a stable hash of the name
            index = 0;
            for (const char of name) { index = (index * 31 + char.codePointAt(0)) >>> 0; }
        }
        plotColorCache.set(name, BILLBOARD_DEFAULT_COLORS[index % BILLBOARD_DEFAULT_COLORS.length]);
    }
    return plotColorCache.get(name);
}

/**
 * Returns the distance from a point to a line segment.
 * @param {{x: number, y: number}} point - The point.
 * @param {{x: number, y: number}} start - The segment's start.
 * @param {{x: number, y: number}} end - The segment's end.
 * @returns {number} The distance, in the points' units.
 */
function distanceToSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    // where the nearest point is along the segment, from 0 (start) to 1 (end)
    const t = lengthSquared === 0 ? 0
        : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
    return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}
