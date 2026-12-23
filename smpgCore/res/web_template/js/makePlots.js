// This file contains the code to construct the specific plots

"use strict";

function makeAccumulationsPlot(containerElement) {
    let xNames = [...datasetProperties['sub_season_monitoring_ids']];
    let xsDefinition = {
        'default_xs': ascendingArray(xNames.length),
        'scatter_xs': [xNames.length - 1, xNames.length - 1],
        // the forecast inside the season, from the current period (see forecast_monitoring_length)
        'forecast_xs': ascendingArray(datasetProperties.forecast_monitoring_length + 1, currentMonitoringLength - 1),
    };
    const xsDataRelation = {
            'Forecast Accumulation': 'forecast_xs',
            'LTA±St. Dev.': 'scatter_xs',
            '(33, 67) Pctl.': 'scatter_xs',
    };
    const plotTypes = {
            'LTA±20%': 'area-line-range',
            'LTA±St. Dev.': 'scatter',
            '(33, 67) Pctl.': 'scatter',
    };
    const getAccumulationsPlotData = (index) => {
        let data = {
            ...selected_seasons_cumsum[index],
            'LTA±20%': arrayMoreLess20(seasonal_long_term_stats[index]['LTA']),
            'LTA': seasonal_long_term_stats[index]['LTA'],
            'LTA (Sel. Yrs.)': selected_seasons_long_term_stats[index]['LTA'],
            'Current Season Accumulation':place_long_term_stats[index]['Current Season Accumulation']
            .slice(monitoringOffset),
            'LTA±St. Dev.': [
                seasonal_general_stats[index]['LTA'] + seasonal_general_stats[index]['St. Dev.'],
                seasonal_general_stats[index]['LTA'] - seasonal_general_stats[index]['St. Dev.'],
            ],
            '(33, 67) Pctl.': [
                place_general_stats[index]['Climatology 33 Pctl.'],
                place_general_stats[index]['Climatology 67 Pctl.'],
            ],
            'Forecast Accumulation': [
                place_general_stats[index]['Current Accumulation to Present'], 
                ...place_long_term_stats[index]['Current+Forecast Accumulation']
                .slice(monitoringOffset+currentMonitoringLength),
            ],
        };
        return data;
    };
    // The current period, the last one with observed data, when it's in the monitoring season
    // (from its place in the year, so also when the observed data ends before or after the season)
    // The current period's position, which may be outside the season (see currentLength)
    const getCurrentX = () => {
        // currentLength is -1 when the whole year has data (see getCurrentPeriodId())
        const length = currentLength >= 0 ? currentLength : datasetProperties.sub_season_ids.length;
        return length === 0 ? null : length - 1 - monitoringOffset;
    };
    const getAccumulationsGridLines = () => {
        const currentX = getCurrentX();
        if (ignoreCurrentSeason || currentX === null || currentX < 0 || currentX >= xNames.length) {
            return [];
        }
        return [{
            value: currentX,
            text: `${getDisplayName('Current Period')} (${getCurrentPeriodId()})`,
            position: "end",
            class: "current-period-marker",
        }];
    };
    const plot = new BBPlot(containerElement, getAccumulationsPlotData, xNames, 
        xsDefinition, xsDataRelation, plotTypes, getAccumulationsGridLines);
    // Where the table's values are read, as the point's index in its series: the current period
    // (the season's end when the current period is after it or without a current season, and none
    // before the season), and the forecast's end (Forecast Accumulation's last point, from the
    // current period, see forecast_xs)
    plot.markerIndexGetter = (at) => {
        if (at === 'forecast-end') {
            return hasForecast && !ignoreCurrentSeason ? datasetProperties.forecast_monitoring_length : null;
        }
        if (at !== 'current-period') { return null; }
        if (ignoreCurrentSeason) { return xNames.length - 1; }
        const currentX = getCurrentX();
        return currentX === null || currentX < 0 ? null : Math.min(currentX, xNames.length - 1);
    };
    return plot;
}

function makeAccumulationsTable(containerElement) {
    const getAccumulationsTableData = (index) => {
        if (ignoreCurrentSeason) {
            // without a current season, the assessment is at the end of the season
            return {
                "Assessment at EOS": [
                    [null, 'Sel. Yrs.', 'Clim.'],
                    ['LTA', selected_seasons_general_stats[index]['LTA'], seasonal_general_stats[index]['LTA']],
                ],
            };
        }
        // each row is the statistic it shows, named by getDisplayName() (see Table.update())
        let data = {};
        data['Assessment at Current Period'] = [
            [null, 'Sel. Yrs.', 'Clim.'],
            ['LTA up to Current Period', selected_seasons_general_stats[index]['LTA up to Current Period'], seasonal_general_stats[index]['LTA up to Current Period']],
            ['Total up to Current Period Pct. of Avg.', selected_seasons_general_stats[index]['Total up to Current Period Pct. of Avg.'], seasonal_general_stats[index]['Total up to Current Period Pct. of Avg.']],
        ]
        data["[hide header]"] = [
            ['Current Accumulation to Present', place_general_stats[index]['Current Accumulation to Present']],
        ];
        if(hasForecast) {
            data["[hide header]"].push(
            ['Current Accumulation to Forecast', place_general_stats[index]['Current Accumulation to Forecast']]);
        }

        return data;
    };

    const table = new Table(containerElement, getAccumulationsTableData)
    return table;
}

function makeAccumulationsCard(containerElement) {
    return {
        "plot": makeAccumulationsPlot(containerElement),
        "table": makeAccumulationsTable(containerElement),
    }
}

///////////////////////////////////////////////////////////////////////////////

function makeCurrentYearPlot(containerElement) {
    let xNames = [...datasetProperties['sub_season_ids']];
    
    let xsDefinition = {
        'default_xs': ascendingArray(xNames.length),
        'forecast_xs': ascendingArray(Math.max(parameters.forecast_length, 1), currentLength),
    };
    let xsDataRelation = {
        'Forecast': 'forecast_xs',
    };
    const plotTypes = {
        'Current Season': 'bar',
        'Forecast': 'bar',
        'Climatology Average': 'line',
    };
    const makeCurrentYearPlotData = (index) => {
        const xLength = seasonal_current_totals[index].length + 1;
        let data = {
            'Current Season': place_long_term_stats[index]['Current Season'],
            'Climatology Average': place_long_term_stats[index]['Climatology Average'],
            'Forecast': place_long_term_stats[index]['Forecast']
            .slice(currentLength),
        }
        // The year in view over the whole year, next to the current season
        const yearValues = yearInView && seasonal_series[index]?.[yearInView];
        if (yearValues) {
            data[yearInView] = yearValues;
        }
        return data;
    };
    const makeCurrentYearPlotGridLines = (index) => {
        let sosAvgClass = place_general_stats[index]['Start of Season of Avg.'];
        let sosCurrentClass = place_general_stats[index]['Start of Season'];
        let sosForecastClass = place_general_stats[index]['Forecast Start of Season'];
        let gridLines = [];
        if (place_general_stats[index]['Start of Season of Avg. Raw'] !== null) {
            gridLines.push({
            value: place_general_stats[index]['Start of Season of Avg. Raw'],
            text: getDisplayName('Start of Season of Avg.', { short: true }),
            position: "middle",
            class: "sos-marker avg-sos-marker"
            });
        } 
        if (place_general_stats[index]['Start of Season Raw'] !== null
            && sosCurrentClass !== null
        ) {
            gridLines.push({
            value: place_general_stats[index]['Start of Season Raw'],
            text: getDisplayName(sosCurrentClass.startsWith('Possible Start') ? 'Possible SOS' : 'SOS of Current Season'),
            position: "start",
            class: "sos-marker current-sos-marker"
            });
        }
        if (hasForecast
            && place_general_stats[index]['Forecast Start of Season Raw'] !== null
            && place_general_stats[index]['Forecast Start of Season Raw'] !== place_general_stats[index]['Start of Season Raw']
            && sosForecastClass !== null
        ) {
            gridLines.push({
            value: place_general_stats[index]['Forecast Start of Season Raw'],
            text: getDisplayName(sosForecastClass.startsWith('Possible Start') ? 'Possible SOS of Forecast' : 'SOS of Forecast'),
            position: "start",
            class: "sos-marker forecast-sos-marker"
            });
        }
        return gridLines;
    };
    const options = {
            bar: {
                zerobased: true,
            },
            // the season monitoring window. A period's bar is centred on its index, so the region
            // starts and ends half a period out (-0.5) to fully enclose the first and last bars,
            // instead of cutting them at their centres (season_end_index is the position after
            // the window's last period, so its -0.5 is the half after the last one)
            regions: [{
                axis: "x",
                start: datasetProperties.season_start_index - 0.5,
                end: datasetProperties.season_end_index - 0.5,
                class: "monitoring-window-region",
                label: { text: getDisplayName("Monitoring Season") },
            }],
        }
    const plot = new BBPlot(containerElement, makeCurrentYearPlotData, xNames, 
        xsDefinition, xsDataRelation, plotTypes, makeCurrentYearPlotGridLines, options);
    return plot;
}

function makeCurrentYearTable(containerElement) {
    // Only the start of season belongs to this chart of the calendar year; the season's LTA and
    // St. Dev. are in the Ensembles' EOS Statistics
    const getAccumulationsCurrentTableData = (index) => {
        let data = {};
        if (hasSos && ignoreCurrentSeason) {
            // only the historical start of season is defined without a current season
            data["Start of Season (SOS)"] = [
                ['Start of Season of Avg.', place_general_stats[index]['Start of Season of Avg.']],
            ];
        } else if (hasSos) {
            data["Start of Season (SOS)"] = [
                ['Start of Season', place_general_stats[index]['Start of Season']],
                ['Start of Season of Avg.', place_general_stats[index]['Start of Season of Avg.']],
                ['Start of Season Anomaly', place_general_stats[index]['Start of Season Anomaly']],
            ];
            // the start with the forecast only when the forecast changes it
            const stats = place_general_stats[index];
            if (hasForecast && (stats['Forecast Start of Season'] !== stats['Start of Season']
                || stats['Forecast Start of Season Anomaly'] !== stats['Start of Season Anomaly'])) {
                data["Start of Season (SOS)"].push(['Forecast Start of Season', stats['Forecast Start of Season']]);
                data["Start of Season (SOS)"].push(['Forecast Start of Season Anomaly', stats['Forecast Start of Season Anomaly']]);
            }
        }
        return data;
    };

    const table = new Table(containerElement, getAccumulationsCurrentTableData)
    return table;
}

function makeCurrentYearCard(containerElement) {
    return {
        "plot": makeCurrentYearPlot(containerElement),
        // its table only has the start of season
        ...(hasSos ? { "table": makeCurrentYearTable(containerElement) } : {}),
    }
}

///////////////////////////////////////////////////////////////////////////////

function makeEnsemblePlot(containerElement) {
    let xNames = datasetProperties['sub_season_monitoring_ids'];
    
    const xsDefinition = {
        'default_xs': ascendingArray(xNames.length),
        'scatter_xs': [xNames.length - 1, xNames.length - 1],
    };
    const xsDataRelation = {
            'E. LTA±St. Dev.': 'scatter_xs',
            '(33, 67) Pctl.': 'scatter_xs',
            'E. (33, 67) Pctl.': 'scatter_xs',
    };
    const plotTypes = {
            'LTA±20%': 'area-line-range',
            'E. LTA±St. Dev.': 'scatter',
            '(33, 67) Pctl.': 'scatter',
            'E. (33, 67) Pctl.': 'scatter',
    };
    const getEnsemblePlotData = (index) => {
        const xLength = seasonal_current_totals[index].length + 1;
        return {
            ...selected_seasons_ensemble[index],
            'LTA±20%': arrayMoreLess20(seasonal_long_term_stats[index]['LTA']),
            'LTA': seasonal_long_term_stats[index]['LTA'],
            'Ensemble Med.': selected_seasons_long_term_stats[index]['Ensemble Med.'],
            'Current Season Accumulation': place_long_term_stats[index]['Current Season Accumulation']
            .slice(monitoringOffset),
            'E. LTA±St. Dev.': [
                selected_seasons_general_stats[index]['E. LTA'] + selected_seasons_general_stats[index]['St. Dev.'],
                selected_seasons_general_stats[index]['E. LTA'] - selected_seasons_general_stats[index]['St. Dev.'],
            ],
            '(33, 67) Pctl.': [
                place_general_stats[index]['Climatology 33 Pctl.'],
                place_general_stats[index]['Climatology 67 Pctl.'],
            ],
            'E. (33, 67) Pctl.': [
                selected_seasons_general_stats[index]['Ensemble 33 Pctl.'],
                selected_seasons_general_stats[index]['Ensemble 67 Pctl.'],
            ],
        }
    };
    const plot = new BBPlot(containerElement, getEnsemblePlotData, xNames, 
        xsDefinition, xsDataRelation, plotTypes);
    return plot;
}

function makeEnsembleTable(containerElement) {
    const getAccumulationsCurrentTableData = (index) => {
        return {
            "EOS Statistics": [
                [null, 'Sel. Yrs.', 'Clim.'],
                // the season's climatology, then the scenarios
                ['LTA', selected_seasons_general_stats[index]['LTA'], seasonal_general_stats[index]['LTA']],
                ['St. Dev.', selected_seasons_general_stats[index]['St. Dev.'], seasonal_general_stats[index]['St. Dev.']],
                ['Ensemble Med.', selected_seasons_general_stats[index]['Ensemble Med.'], seasonal_general_stats[index]['Ensemble Med.']],
                ['Ensemble Med. Pct. of Avg.', selected_seasons_general_stats[index]['Ensemble Med. Pct. of Avg.'], seasonal_general_stats[index]['Ensemble Med. Pct. of Avg.']],
                ['Ensemble Med. Pctl.', selected_seasons_general_stats[index]['Ensemble Med. Pctl.'], seasonal_general_stats[index]['Ensemble Med. Pctl.']],
            ],
            "Probability at EOS": [
                [null, 'Sel. Yrs.', 'Clim.'],
                ['Probability Above Normal', selected_seasons_general_stats[index]['Probability Above Normal'], seasonal_general_stats[index]['Probability Above Normal']],
                ['Probability of Normal', selected_seasons_general_stats[index]['Probability of Normal'], seasonal_general_stats[index]['Probability of Normal']],
                ['Probability Below Normal', selected_seasons_general_stats[index]['Probability Below Normal'], seasonal_general_stats[index]['Probability Below Normal']],
            ]
        }
    };

    const table = new Table(containerElement, getAccumulationsCurrentTableData)
    return table;
}

function makeEnsembleCard(containerElement) {
    return {
        "plot": makeEnsemblePlot(containerElement),
        "table": makeEnsembleTable(containerElement),
    }
}

///////////////////////////////////////////////////////////////////////////////

function makeEnsembleWithForecastPlot(containerElement) {
    let xNames = datasetProperties['sub_season_monitoring_ids'];
    
    const xsDefinition = {
        'default_xs': ascendingArray(xNames.length),
        'scatter_xs': [xNames.length - 1, xNames.length - 1],
        // the forecast inside the season, from the current period (see forecast_monitoring_length)
        'forecast_xs': ascendingArray(datasetProperties.forecast_monitoring_length + 1, currentMonitoringLength - 1),
    };
    const xsDataRelation = {
        'Forecast Accumulation': 'forecast_xs',
        'E. LTA w. Forecast±St. Dev.': 'scatter_xs',
        'E. LTA±St. Dev.': 'scatter_xs',
        '(33, 67) Pctl.': 'scatter_xs',
        'E. w. Forecast (33, 67) Pctl.': 'scatter_xs',
    };
    const plotTypes = {
        'E. LTA w. Forecast±St. Dev.': 'scatter',
        'LTA±20%': 'area-line-range',
        'E. LTA±St. Dev.': 'scatter',
        '(33, 67) Pctl.': 'scatter',
        'E. w. Forecast (33, 67) Pctl.': 'scatter',
    };
    const getEnsemblePlotData = (index) => {
        const xLength = seasonal_current_totals[index].length + 1;
        return {
            ...selected_seasons_ensemble_with_forecast[index],
            'LTA±20%': arrayMoreLess20(seasonal_long_term_stats[index]['LTA']),
            'LTA': seasonal_long_term_stats[index]['LTA'],
            'Ensemble Med. w. Forecast': selected_seasons_long_term_stats[index]['Ensemble Med. w. Forecast'],
            'Current Season Accumulation': place_long_term_stats[index]['Current Season Accumulation']
            .slice(monitoringOffset),
            'E. LTA w. Forecast±St. Dev.': [
                selected_seasons_general_stats[index]['E. LTA w. Forecast'] + selected_seasons_general_stats[index]['St. Dev.'],
                selected_seasons_general_stats[index]['E. LTA w. Forecast'] - selected_seasons_general_stats[index]['St. Dev.'],
            ],
            '(33, 67) Pctl.': [
                place_general_stats[index]['Climatology 33 Pctl.'],
                place_general_stats[index]['Climatology 67 Pctl.'],
            ],
            'E. w. Forecast (33, 67) Pctl.': [
                selected_seasons_general_stats[index]['Ensemble 33 Pctl. w. Forecast'],
                selected_seasons_general_stats[index]['Ensemble 67 Pctl. w. Forecast'],
            ],
            'Forecast Accumulation': [
                place_general_stats[index]['Current Accumulation to Present'], 
                ...place_long_term_stats[index]['Current+Forecast Accumulation']
                .slice(monitoringOffset+currentMonitoringLength),
            ],
        }
    };
    const plot = new BBPlot(containerElement, getEnsemblePlotData, xNames, 
        xsDefinition, xsDataRelation, plotTypes);
    return plot;
}

function makeEnsembleWithForecastTable(containerElement) {
    const getAccumulationsCurrentTableData = (index) => {
        return {
            "EOS Statistics": [
                [null, 'Sel. Yrs.', 'Clim.'],
                // the season's climatology, then the scenarios
                ['LTA', selected_seasons_general_stats[index]['LTA'], seasonal_general_stats[index]['LTA']],
                ['St. Dev.', selected_seasons_general_stats[index]['St. Dev.'], seasonal_general_stats[index]['St. Dev.']],
                ['Ensemble Med. w. Forecast', selected_seasons_general_stats[index]['Ensemble Med. w. Forecast'], seasonal_general_stats[index]['Ensemble Med. w. Forecast']],
                ['Ensemble Med. w Forecast Pct. of Avg.', selected_seasons_general_stats[index]['Ensemble Med. w Forecast Pct. of Avg.'], seasonal_general_stats[index]['Ensemble Med. w Forecast Pct. of Avg.']],
                ['Ensemble Med. Pctl. w. Forecast', selected_seasons_general_stats[index]['Ensemble Med. Pctl. w. Forecast'], seasonal_general_stats[index]['Ensemble Med. Pctl. w. Forecast']],
            ],
            "Probability at EOS": [
                [null, 'Sel. Yrs.', 'Clim.'],
                ['Probability Above Normal w. Forecast', selected_seasons_general_stats[index]['Probability Above Normal w. Forecast'], seasonal_general_stats[index]['Probability Above Normal w. Forecast']],
                ['Probability of Normal w. Forecast', selected_seasons_general_stats[index]['Probability of Normal w. Forecast'], seasonal_general_stats[index]['Probability of Normal w. Forecast']],
                ['Probability Below Normal w. Forecast', selected_seasons_general_stats[index]['Probability Below Normal w. Forecast'], seasonal_general_stats[index]['Probability Below Normal w. Forecast']],
            ]
        }
    };

    const table = new Table(containerElement, getAccumulationsCurrentTableData)
    return table;
}

function makeEnsembleWithForecastCard(containerElement) {
    return {
        "plot": makeEnsembleWithForecastPlot(containerElement),
        "table": makeEnsembleWithForecastTable(containerElement),
    }
}

///////////////////////////////////////////////////////////////////////////////

// The year in view on the Percentiles charts: every year can be a scatter series (a dot drawn in
// its color, see BBPlot.raiseMarkers()), so the bars' widths don't change
const yearInViewMarkTypes = () =>
    Object.fromEntries(datasetProperties['year_ids'].map((year) => [year, 'scatter']));

/**
 * Returns the year in view's dot on a Percentiles chart: a series named after the year, empty
 * except at its season, at its bar's value; none without a year in view.
 * @param {Array<number>} seasonValues - The past seasons' bars, in the order of the years.
 * @returns {Object} {year: values}, or {}.
 */
function yearInViewMark(seasonValues) {
    const position = yearInView ? datasetProperties['year_ids'].indexOf(yearInView) : -1;
    if (position < 0) { return {}; }
    return { [yearInView]: seasonValues.map((value, i) => i === position ? value : null) };
}

function makeAccumulationPercentilesPlot(containerElement) {
    let xNames = [...datasetProperties['year_ids']];
    // without a current season the bars are the past seasons' totals only
    if (!ignoreCurrentSeason) {
        xNames.push(datasetProperties['current_season_id']);
    }
    
    const customSettings = {
    };
    const xsDefinition = {
        'default_xs': ascendingArray(xNames.length),
        'end_xs': [xNames.length - 1],
    };
    const xsDataRelation = {
        'Current Season': 'end_xs',
    };
    const plotTypes = {
        'Seasonal Accumulation': 'bar',
        'Current Season': 'bar',
        // the year in view: a dot on its bar (see yearInViewMark())
        ...yearInViewMarkTypes(),
        'Climatology Average': 'line',
        'D4: 3 Pctl.': 'line',
        'D3: 6 Pctl.': 'line',
        'D2: 11 Pctl.': 'line',
        'D1: 21 Pctl.': 'line',
        'D0: 31 Pctl.': 'line',
        '67 Pctl.': 'line',
    };
    const getAccumulationsCurrentPlotData = (index) => {
        const xLength = seasonal_current_totals[index].length + ignoreCurrentSeason;
        return {
            'Seasonal Accumulation': seasonal_current_totals[index],
            'Current Season': [place_general_stats[index]['Current Accumulation to Present']],
            'Climatology Average': extendScalar(place_general_stats[index]['Climatology Average at Current Dekad'], xLength),
            '67 Pctl.': extendScalar(place_general_stats[index]['Seasonal 67 Pctl.'], xLength),
            '33 Pctl.': extendScalar(place_general_stats[index]['Seasonal 33 Pctl.'], xLength),
            'D1: 21 Pctl.': extendScalar(place_general_stats[index]['Seasonal 21 Pctl.'], xLength),
            'D2: 11 Pctl.': extendScalar(place_general_stats[index]['Seasonal 11 Pctl.'], xLength),
            'D3: 6 Pctl.': extendScalar(place_general_stats[index]['Seasonal 6 Pctl.'], xLength),
            'D4: 3 Pctl.': extendScalar(place_general_stats[index]['Seasonal 3 Pctl.'], xLength),
            ...yearInViewMark(seasonal_current_totals[index]),
        }
    };
    const plot = new BBPlot(containerElement, getAccumulationsCurrentPlotData, xNames, 
        xsDefinition, xsDataRelation, plotTypes, null, customSettings);
    return plot;
}

function makeAccumulationPercentilesTable(containerElement) {
    const getAccumulationsCurrentTableData = (index) => {
        return {
            "Historical Rainfall Statistics": [
                ['Seasonal 67 Pctl.', place_general_stats[index]['Seasonal 67 Pctl.'], null],
                ['Seasonal 33 Pctl.', place_general_stats[index]['Seasonal 33 Pctl.'], null],
                ['Seasonal 11 Pctl.', place_general_stats[index]['Seasonal 11 Pctl.'], null],
            ],
            ...(ignoreCurrentSeason ? {} : {
                "Current Season Statistics": [
                    ['Current Season Pctl.', place_general_stats[index]['Current Season Pctl.']],
                ],
            }),
        }
    };

    const table = new Table(containerElement, getAccumulationsCurrentTableData)
    return table;
}

function makeAccumulationPercentilesCard(containerElement) {
    return {
        "plot": makeAccumulationPercentilesPlot(containerElement),
        "table": makeAccumulationPercentilesTable(containerElement),
    }
}

///////////////////////////////////////////////////////////////////////////////

function makeForecastAccumulationPercentilesPlot(containerElement) {
    let xNames = [...datasetProperties['year_ids']];
    xNames.push(datasetProperties['current_season_id']);

    // Each bar's width as a share of its season's slot. billboard.js divides bar.width.ratio
    // among the bar series shown, so the ratio follows how many are shown (see keepBarWidth())
    // Known limitation: overlapped bars are placed from how many bar series are shown (at the
    // tick's center minus width × (shown / 2 - 1)), so they're centered with all three shown and
    // shift right by half a bar for each one hidden from the legend; the ratio can't change that.
    // A fix: stacked bars (data.groups) of the accumulation to date and the forecast's increment
    // (the total to the end of the forecast minus it, exported by Python, as calculations stay
    // there), one slot per season whatever is hidden. Its tradeoff: the tooltip and the pink
    // part's value show the increment instead of the total to the end of the forecast (unless
    // formatted back), and hiding the accumulation to date drops the pink part to the axis
    const BAR_SLOT_SHARE = 1.75 / 3;
    // The bar series hidden from the legend, kept from billboard.js's onhidden and onshown, as
    // the chart's own list of shown series is incomplete during a load
    const hiddenBars = new Set();
    // Keeps the bars' width when a series is hidden or shown from the legend
    const keepBarWidth = (chart) => {
        const barsShown = Object.keys(plotTypes)
            .filter((id) => plotTypes[id] === 'bar' && !hiddenBars.has(id)).length;
        // a redraw during a load breaks the chart (see BBPlot.update()): the load draws with it
        chart.config('bar.width.ratio', BAR_SLOT_SHARE * Math.max(barsShown, 1), !plot.runningLoad);
    };
    const customSettings = {
        bar: {
            overlap: true,
            padding: 0,
            width: {
                // the three bar series below, all shown
                ratio: BAR_SLOT_SHARE * 3,
            },
        },
        // `this` is the chart; ids are the series shown or hidden
        data: {
            onshown(ids) {
                ids.forEach((id) => hiddenBars.delete(id));
                keepBarWidth(this);
            },
            onhidden(ids) {
                ids.forEach((id) => hiddenBars.add(id));
                keepBarWidth(this);
            },
        },
        // every season's bars in one slot: up to the end of the forecast (pink) behind, up to the
        // current period in front
        groups: [
            [
                'Seasonal Accumulation to Forecast',
                'Seasonal Accumulation to Present',
                'Current Season',
            ],
        ],
    };
    
    const xsDefinition = {
        'default_xs': ascendingArray(xNames.length),
    };
    // the three bar series are on every season's position, so their bars share its slot
    const xsDataRelation = {};
    const plotTypes = {
        'Seasonal Accumulation to Present': 'bar',
        'Seasonal Accumulation to Forecast': 'bar',
        'Current Season': 'bar',
        // the year in view: a dot on its bar (see yearInViewMark())
        ...yearInViewMarkTypes(),
        'Climatology Average': 'line',
        'D4: 3 Pctl.': 'line',
        'D3: 6 Pctl.': 'line',
        'D2: 11 Pctl.': 'line',
        'D1: 21 Pctl.': 'line',
        'D0: 31 Pctl.': 'line',
        '67 Pctl.': 'line',
    };
    const getForecastAccumulationsCurrentPlotData = (index) => {
        const xLength = seasonal_current_totals[index].length + 1;
        return {
            // the past seasons' and then the current season's accumulation to the end of the forecast
            'Seasonal Accumulation to Forecast': [...seasonal_forecast_totals[index],
                place_general_stats[index]['Current Accumulation to Forecast']],
            'Seasonal Accumulation to Present': seasonal_current_totals[index],
            // empty for the past seasons, so its bar is at the current season's position
            'Current Season': [...seasonal_current_totals[index].map(() => null),
                place_general_stats[index]['Current Accumulation to Present']],
            'Climatology Average': extendScalar(place_general_stats[index]['Climatology Average at Forecast'], xLength),
            '67 Pctl.': extendScalar(place_general_stats[index]['Seasonal Forecast 67 Pctl.'], xLength),
            '33 Pctl.': extendScalar(place_general_stats[index]['Seasonal Forecast 33 Pctl.'], xLength),
            'D1: 21 Pctl.': extendScalar(place_general_stats[index]['Seasonal Forecast 21 Pctl.'], xLength),
            'D2: 11 Pctl.': extendScalar(place_general_stats[index]['Seasonal Forecast 11 Pctl.'], xLength),
            'D3: 6 Pctl.': extendScalar(place_general_stats[index]['Seasonal Forecast 6 Pctl.'], xLength),
            'D4: 3 Pctl.': extendScalar(place_general_stats[index]['Seasonal Forecast 3 Pctl.'], xLength),
            // on the total to the end of the forecast, where this chart compares the seasons
            ...yearInViewMark(seasonal_forecast_totals[index]),
        }
    };
    const plot = new BBPlot(containerElement, getForecastAccumulationsCurrentPlotData, xNames, 
        xsDefinition, xsDataRelation, plotTypes, null, customSettings);
    return plot;
}

function makeForecastAccumulationPercentilesTable(containerElement) {
    const getForecastAccumulationsCurrentTableData = (index) => {
        return {
            "Historical Rainfall Statistics": [
                ['Seasonal Forecast 67 Pctl.', place_general_stats[index]['Seasonal Forecast 67 Pctl.'], null],
                ['Seasonal Forecast 33 Pctl.', place_general_stats[index]['Seasonal Forecast 33 Pctl.'], null],
                ['Seasonal Forecast 11 Pctl.', place_general_stats[index]['Seasonal Forecast 11 Pctl.'], null],
            ],
            "Current Season Statistics": [
                ['Forecast Pctl.', place_general_stats[index]['Forecast Pctl.']],
            ]
        }
    };

    const table = new Table(containerElement, getForecastAccumulationsCurrentTableData)
    return table;
}

function makeForecastAccumulationPercentilesCard(containerElement) {
    return {
        "plot": makeForecastAccumulationPercentilesPlot(containerElement),
        "table": makeForecastAccumulationPercentilesTable(containerElement),
    }
}
