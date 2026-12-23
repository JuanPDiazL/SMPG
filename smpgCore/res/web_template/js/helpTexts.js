// This file contains the cards' help: the texts shown by a card's help button, and the functions
// that show them. A card's help is chosen in its layout entry (smpgOpts.help, one of the ids of
// HELP_TEXTS). The texts are part of the report, so they work without internet; only the link to
// the user guide needs a connection. They describe the cards' charts and tables, so they change
// with the charts' titles, series and table texts.

"use strict";

const HELP_GUIDE_URL = "https://help.fews.net/en/tools/v3/smpg-tool";

// A name in the help, from getDisplayName(), in bold: the help is built when it's opened (see
// openHelp()), so it shows the names the charts, tables and maps show
const helpName = (id, short = false) => `<b>${getDisplayName(id, { short })}</b>`;

// Shared by the cards that show the start of season
const helpSosRule = () => `<p><b>How the start of season (SOS) is detected.</b> A period is a
candidate when its rainfall reaches the 1st threshold and the next period has rain. The start is
confirmed when the two periods after the candidate together reach the 2nd threshold. The thresholds
are set in the plugin's Rainy Season Detection Preferences:</p>
<ul>
<li><b>Fixed Threshold</b>: both in mm.</li>
<li><b>Percent of Climatology</b>: the 1st as a percent of the candidate period's climatology
average, the 2nd as a percent of the climatology average of the second period after it; the mm
thresholds are the fallback.</li>
</ul>
<p>The same rule runs over the monitoring season of the current year and of every climatology year.
It doesn't look before the monitoring season, so a start at its first period is written with
<b>≤</b> (e.g. ≤Mar-1: then or earlier). The legend has a color for each of the first periods; a
later start is written with <b>≥</b> the last of them. A candidate that isn't confirmed yet is a <b>Possible Start</b>. The ${helpName("Start of Season of Avg.", true)}
is the median start of the climatology years that started. The ${helpName("Start of Season Anomaly", true)}
is how many periods the current start is early or late compared with it; <b>Yet to Start</b> while
there is no start to compare.</p>`;

const helpEnsemble = () => `<p><b>What it shows.</b> Possible ends of the season. Each scenario is
the rainfall observed so far, completed with the rainfall of one year from the next period to the
end of the season.</p>
<p><b>Scenario</b> = ${getDisplayName("Current Accumulation to Present", { short: true })} + rainfall
of year <i>y</i> from the next period to the end of the season.</p>
<ul>
<li>Thin lines: one scenario per selected year. Click one to make its year the year in view.</li>
<li>${helpName("Ensemble Med.")} (black, dashed): the median of the scenarios.</li>
<li>${helpName("Current Season Accumulation")} (blue): the rainfall added up so far this season.</li>
<li>${helpName("LTA")} (red) and ${helpName("LTA±20%")} (band): the climatology average.</li>
<li>At the end of the season. Climatology: ${helpName("(33, 67) Pctl.")} (red dashes), the 33rd
and 67th percentiles of the climatology years' season totals, which bound the normal range.
Ensemble: ${helpName("E. (33, 67) Pctl.")} (black dashes), the 33rd and 67th percentiles of the
scenarios, and ${helpName("E. LTA±St. Dev.")} (orange dots), the scenarios' average ± the selected
years' standard deviation.</li>
</ul>
<p><b>Tables.</b> ${helpName("Sel. Yrs.")} builds the scenarios with the selected years;
${helpName("Clim.")} with all the climatology years. Each column compares with its own average, but
both use the normal range of the climatology. The first rows of ${helpName("EOS Statistics")}
(${getDisplayName("LTA", { short: true })} and ${getDisplayName("St. Dev.", { short: true })})
describe the season totals of the years, not the ensemble.</p>
<ul>
<li>${helpName("Ensemble Med. Pct. of Avg.", true)} = ${getDisplayName("Ensemble Med.")} ÷
${getDisplayName("LTA")} × 100.</li>
<li>${helpName("Ensemble Med. Pctl.", true)}: the percentile of the median among the season totals
of all past seasons.</li>
<li>${helpName("Probability Below Normal", true)} = scenarios with a season total below the 33rd
percentile of the climatology ÷ all scenarios × 100.</li>
<li>${helpName("Probability of Normal", true)}: from the 33rd percentile (included) to the 67th (not
included). ${helpName("Probability Above Normal", true)}: at or above the 67th.</li>
</ul>
<p>Each scenario has the same weight: with <i>n</i> years, the probabilities move in steps of
100 ÷ <i>n</i> % (about 14 % with 7 selected years).</p>`;

// The Percentiles help's drought table: each line (its id), its U.S. Drought Monitor category and
// the percentiles of a season in it
const HELP_DROUGHT_ROWS = [
    ["D1: 21 Pctl.", "Moderate drought", "11 to 20"],
    ["D2: 11 Pctl.", "Severe drought", "6 to 10"],
    ["D3: 6 Pctl.", "Extreme drought", "3 to 5"],
    ["D4: 3 Pctl.", "Exceptional drought", "0 to 2"],
];

const helpPercentiles = () => `<p><b>What it shows.</b> The current season's accumulation up to the
current period, ranked among all past seasons in the data.</p>
<ul>
<li>One bar per past season (light blue): its rainfall from the start of the monitoring season up to
the same period. The last bar (blue) is the current season. Click a bar to make its year the year in
view: its bar then has a dot of the year's color on top.</li>
<li>${helpName("Climatology Average")} (red line): the average of the climatology years for the same
periods.</li>
<li>${helpName("67 Pctl.")} and ${helpName("33 Pctl.")}: the upper and lower limits of the normal
range.</li>
<li><b>D1</b> to <b>D4</b>: drought categories (see below).</li>
</ul>
<p><b>Percentile</b> = the share of past seasons with less rainfall by the same period (ties count
half): low percentiles are dry seasons, high ones wet. Every past season in the rainfall file
counts, not only the climatology years.</p>
<p><b>Drought categories D1 to D4.</b> They follow the U.S. Drought Monitor. Each line marks the
upper limit of its category, so a season below the line is in that category or a worse one.</p>
<table class="w3-table report-dialog-table">
<tr><th>Line</th><th>Category</th><th>Percentiles</th></tr>
${HELP_DROUGHT_ROWS.map(([id, category, percentiles]) =>
    `<tr><td>${getDisplayName(id)}</td><td>${category}</td><td>${percentiles}</td></tr>`).join("\n")}
</table>
<p>For example, a current season below the ${getDisplayName("D2: 11 Pctl.")} line is among the
driest 10 % of past seasons by this period. These categories use rainfall only; they do not declare
a drought, which the U.S. Drought Monitor does by combining many indicators.</p>`;

// Shared by the Rich Text cards: editing their text
const HELP_RICH_TEXT_EDIT = `<p>In the report's edit mode, the card's edit button opens the
editor: the text can be changed, and values inserted with the template variable button. The text is
saved with the report.</p>`;

// The map help's table: each row's statistics (shown by their names) and what they show; built
// when the help is opened, as yearInView.js (YEAR_IN_VIEW_MAP_STAT) loads after this file
const helpMapRows = () => [
    [["Current Accumulation to Present"], "Rainfall from the start of the monitoring season to the current period (mm)."],
    [["Average Total"], "Average rainfall of the whole season, climatology years (mm)."],
    [["Current Period Pct. of Avg."], "Rainfall of the <b>last period only</b> ÷ its average × 100."],
    [["Total up to Current Period Pct. of Avg."], "Accumulation to date ÷ LTA up to the current period × 100."],
    [["Total up to Forecast Pct. of Avg."], "(Accumulation to date + forecast inside the season) ÷ LTA up to the end of the forecast × 100."],
    [["Forecast 1st Period Pct. of Avg.", "Forecast 2nd Period Pct. of Avg.", "Forecast 3rd Period Pct. of Avg."], "Forecast of that period ÷ its average × 100."],
    [["Forecast Accumulation Pct. of Avg."], "Forecast of all its periods ÷ their average × 100."],
    [["Current Season Pctl."], "Share of past seasons with less rainfall by the same period."],
    [["Forecast Pctl."], "The same, by the end of the forecast."],
    [["Ensemble Med. Pct. of Avg.", "Ensemble Med. w Forecast Pct. of Avg."], "Median of the scenarios ÷ LTA × 100, selected years."],
    [["Ensemble Med. Pctl.", "Ensemble Med. Pctl. w. Forecast"], "Percentile of that median among past season totals, selected years."],
    [["Probability Below Normal", "Probability Below Normal w. Forecast"], "Scenarios below the 33rd percentile ÷ all scenarios × 100."],
    [["Probability of Normal", "Probability of Normal w. Forecast"], "Scenarios from the 33rd to the 67th percentile ÷ all × 100."],
    [["Probability Above Normal", "Probability Above Normal w. Forecast"], "Scenarios at or above the 67th percentile ÷ all × 100."],
    [["Start of Season"], () => `Period when the season started (see the ${getDisplayName("Current Year Status")} help).`],
    [["Start of Season Anomaly"], "Periods early or late, compared with the median start."],
    [[YEAR_IN_VIEW_MAP_STAT], "With a year in view, its accumulation up to the current period ÷ LTA × 100."],
];

// Each help's title and html: text, or a function building it when the help is opened (see
// openHelp()), for the names it shows
const HELP_TEXTS = {
    "current-year-status": {
        title: () => getDisplayName("Current Year Status"),
        html: () => `<p><b>What it shows.</b> The rainfall of each period of the current calendar
year, compared with the average. It is the first view of the rainy season: how each period compares
with the average, and when the season started. It is the only chart not limited to the monitoring
season, which is the shaded area.</p>
<ul>
<li>${helpName("Current Season")} (blue bars): the rainfall of each period of the current year.</li>
<li>${helpName("Forecast")} (pink bars): the rainfall forecast for the next periods.</li>
<li>${helpName("Climatology Average")} (red line): the average rainfall of each period over the
climatology years.</li>
<li>With a year in view, its rainfall of each period, to compare.</li>
<li>Vertical lines: ${helpName("SOS of Current Season")} (blue), the start of season detected this
year, or ${helpName("Possible SOS")} while it isn't confirmed; ${helpName("Start of Season of Avg.", true)}
(red), the typical start; and ${helpName("SOS of Forecast")} (pink), the start with the forecast
added, when the forecast changes it.</li>
</ul>
<p>${helpName("Start of Season (SOS)")} table, when the start of season detection is on:
${getDisplayName("Start of Season", { short: true })}, ${getDisplayName("Start of Season of Avg.", { short: true })},
${getDisplayName("Start of Season Anomaly", { short: true })} (how many periods early or late), and
the SOS and anomaly with the forecast added when the forecast changes them. Without a current
season, only the ${getDisplayName("Start of Season of Avg.", { short: true })}. The season's
${getDisplayName("LTA")} and ${getDisplayName("St. Dev.")} are in the Ensemble tables.</p>
${helpSosRule()}`,
    },
    "seasonal-accumulations": {
        title: () => getDisplayName("Seasonal Accumulations"),
        html: () => `<p><b>What it shows.</b> The rainfall added up from the start of the monitoring
season, compared with the average for the same periods.</p>
<ul>
<li>${helpName("Current Season Accumulation")} (thick blue line): the rainfall added up so far this
season.</li>
<li>${helpName("Forecast Accumulation")} (pink): the same, continued with the forecast inside the
season.</li>
<li>${helpName("LTA")} (red line) and ${helpName("LTA±20%")} (shaded band): the average
accumulation of the climatology years.</li>
<li>${helpName("LTA (Sel. Yrs.)")} (red dashed line): the average accumulation of the selected
years.</li>
<li>Thin lines: the accumulation of each selected year. Click one to make its year the year in
view.</li>
<li>At the end of the season, from the climatology years' season totals: ${helpName("(33, 67) Pctl.")}
(red dashes), the 33rd and 67th percentiles, which bound the normal range, and
${helpName("LTA±St. Dev.")} (green dots).</li>
<li>Dashed vertical line: the current period, the last one with observed data.</li>
</ul>
<p><b>Tables.</b> Click an underlined value to show or hide its dot on the chart.</p>
<ul>
<li>${helpName("LTA up to Current Period", true)}: the average accumulation up to the current
period, for the selected years (${helpName("Sel. Yrs.")}) and for the climatology years
(${helpName("Clim.")}).</li>
<li>${helpName("Total up to Current Period Pct. of Avg.", true)} =
${getDisplayName("Current Accumulation to Present", { short: true })} ÷
${getDisplayName("LTA up to Current Period", { short: true })} × 100, for each column.</li>
<li>${helpName("Current Accumulation to Present", true)}: the rainfall added up to the current
period.</li>
<li>${helpName("Current Accumulation to Forecast", true)}: the current accumulation plus the
forecast inside the season.</li>
</ul>
<p>Without a current season, the table shows the ${getDisplayName("LTA")} at the end of the
season.</p>`,
    },
    "seasonal-accumulation-percentiles": {
        title: () => getDisplayName("Seasonal Accumulation Percentiles"),
        html: helpPercentiles,
    },
    "seasonal-accumulation-percentiles-with-forecast": {
        title: () => getDisplayName("Seasonal Accumulation Percentiles with Forecast"),
        html: () => helpPercentiles() + `<p><b>With Forecast</b>: each season has two bars, one in
front of the other: its accumulation up to the current period, and behind it, the taller one up to
the end of the forecast, in pink (${helpName("Seasonal Accumulation to Forecast")}, which shows
or hides them all from the legend). The lines, the percentiles and the
${helpName("Forecast Pctl.", true)} are taken at the end of the forecast.</p>`,
    },
    "ensemble": {
        title: () => getDisplayName("Ensemble"),
        html: helpEnsemble,
    },
    "ensemble-with-forecast": {
        title: () => getDisplayName("Ensemble with Forecast"),
        html: () => helpEnsemble() + `<p><b>With Forecast</b>: the forecast is added after the last
observed period (${helpName("Forecast Accumulation")}, pink), and the scenarios continue after it.
The statistics with the forecast (${getDisplayName("Ensemble Med. w. Forecast")} and the others
marked +Fcst) are the same, with these scenarios.</p>`,
    },
    "map": {
        title: () => getDisplayName("Map"),
        html: () => `<p><b>What it shows.</b> One statistic for every place, so you can see where
the selected place stands within the region. The selected place has a dashed outline; click a place
to select it.</p>
<p>The settings button opens the <b>Map Parameters</b>: the places' labels, the statistic shown
(<b>Selected Map Stat</b>), which classes its legend lists (or <b>Hide</b> for no legend), and its
description.</p>
<p><b>Which years.</b> Maps in % of LTA compare with the climatology LTA. Ensemble and probability
maps use the <b>selected years</b>, like the Briefing. Percentile maps rank among every past
season.</p>
<table class="w3-table report-dialog-table">
<tr><th>Map</th><th>What it shows</th></tr>
${helpMapRows().map(([ids, text]) => `<tr><td>${ids.map((id) => getDisplayName(id)).join("<br>")}</td>`
    + `<td>${typeof text === "function" ? text() : text}</td></tr>`).join("\n")}
</table>`,
    },
    "polygon-briefing": {
        title: "Polygon Briefing",
        html: `<p><b>What it shows.</b> The selected place in words: how its season compares with
the average and with past seasons, and the probability of ending the season below normal with the
selected (analog) years, with and without the forecast when there is one. Its numbers come from the
same statistics as the charts, and follow the selected place.</p>
${HELP_RICH_TEXT_EDIT}`,
    },
    "monitoring-report": {
        title: "Monitoring Report",
        html: `<p><b>What it shows.</b> The analysts' written report on the season. Its links can
change the map's statistic or a card's chart, to show what the text describes.</p>
${HELP_RICH_TEXT_EDIT}`,
    },
    "rich-text": {
        title: "Text",
        html: `<p><b>What it shows.</b> Text written for this report. Its values (rainfall,
percentages, dates) can follow the selected place: they are filled in from the same statistics as
the charts.</p>
${HELP_RICH_TEXT_EDIT}`,
    },
};

// The help a card of each type starts with when its layout entry doesn't choose one (smpgOpts.help),
// also when it's changed to that type; a type without an entry has no help button
const DEFAULT_HELP_IDS = {
    "Rich Text": "rich-text",
};

/**
 * Returns a card type's default help (see DEFAULT_HELP_IDS).
 * @param {string} cardType
 * @returns {string|null} One of HELP_TEXTS' ids, or null.
 */
function getDefaultHelp(cardType) {
    return DEFAULT_HELP_IDS[cardType] ?? null;
}

/**
 * Whether a help id is one of HELP_TEXTS'.
 * @param {string} helpId - A card's help id (smpgOpts.help).
 * @returns {boolean}
 */
function hasHelp(helpId) {
    return typeof helpId === "string" && Object.prototype.hasOwnProperty.call(HELP_TEXTS, helpId);
}

/**
 * Opens a help text in the help window.
 * @param {string} helpId - One of HELP_TEXTS' ids.
 */
function openHelp(helpId) {
    if (!hasHelp(helpId)) { return; }
    const help = HELP_TEXTS[helpId];
    // a title or text built when opened shows the current names (see HELP_TEXTS)
    const title = typeof help.title === "function" ? help.title() : help.title;
    const html = typeof help.html === "function" ? help.html() : help.html;
    const dialog = getDialog("helpDialog", {
        title: "Help",
    });
    dialog.modal.select("header > h3").text(`Help: ${title}`);
    dialog.body.html(`${html}<p>More in the
<a href="${HELP_GUIDE_URL}" target="_blank" rel="noopener">SMPG user guide</a> (needs internet).</p>`);
    dialog.open();
}
