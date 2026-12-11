import os

from qgis.core import (
    QgsVectorLayer,
)

from ..pyqgis_utils import *
from ..utils import Properties, display_name, build_map_legends, MAP_STAT_LEGENDS

# How far inside a range an excluded bound moves for QGIS (see qgis_symbology()): far below the
# values' precision, the CSV files' whole numbers
QGIS_EXCLUDED_BOUND_OFFSET = 1e-6

def qgis_symbology(legend: dict) -> dict:
    """
    Converts a map legend (see MAP_LEGENDS in utils.py) to the symbology apply_symbology() takes:
    a legend of values is categorized, one of ranges graduated, an open end as an infinite bound.
    QGIS's ranges include both of their ends, so a bound the legend excludes (by default the max,
    see the classes' minIncluded/maxIncluded) moves inside its range by QGIS_EXCLUDED_BOUND_OFFSET:
    a value at a boundary then takes the same class as on the web report's map, whatever the order.

    Args:
        legend (dict): The legend, {classes: [{label, color, value | min, max}]}.

    Returns:
        dict: {type: "categorized" | "graduated", legend: {label: {color, values}}}.
    """
    classes = legend['classes']
    if all('value' in legend_class for legend_class in classes):
        return {'type': 'categorized', 'legend': {
            legend_class['label']: {'color': legend_class['color'], 'values': [legend_class['value']]}
            for legend_class in classes}}
    symbology = {'type': 'graduated', 'legend': {}}
    for legend_class in classes:
        min_included = legend_class.get('minIncluded', legend.get('minIncluded', True))
        max_included = legend_class.get('maxIncluded', legend.get('maxIncluded', False))
        lower = legend_class.get('min', float('-inf'))
        upper = legend_class.get('max', float('inf'))
        if not min_included:
            lower += QGIS_EXCLUDED_BOUND_OFFSET
        if not max_included:
            upper -= QGIS_EXCLUDED_BOUND_OFFSET
        symbology['legend'][legend_class['label']] = {'color': legend_class['color'], 'values': [lower, upper]}
    return symbology

def generate_layers_from_csv(map_layer: QgsVectorLayer, join_field: str, selected_stats: list[str], data_path_relation: dict, dataset_properties: Properties):
    """
    Generates QGIS vector layers from a CSV file and adds them to the project.

    Args:
        map_settings (Dict[str, str]): A dictionary of settings for the export 
            process.
        map_layer (QgsVectorLayer): The layer to be used as the base for the 
            generated layers.
        summary_csv_path (str): The path to the CSV file containing the data to 
            be used for generating the layers.
    """
    
    if selected_stats == []: return
    
    attribute_style_relation = {
        'Current Accumulation to Present': {'data': 'general_stats'},
        'Average Total': {'data': 'climatology_stats', 'key': 'LTA'},
        'Current Period Pct. of Avg.': {'data': 'general_stats'},
        'Forecast 1st Period Pct. of Avg.': {'data': 'general_stats'},
        'Forecast 2nd Period Pct. of Avg.': {'data': 'general_stats'},
        'Forecast 3rd Period Pct. of Avg.': {'data': 'general_stats'},
        'Forecast Accumulation Pct. of Avg.': {'data': 'general_stats'},
        'Total up to Current Period Pct. of Avg.': {'data': 'climatology_stats'},
        'Total up to Forecast Pct. of Avg.': {'data': 'climatology_stats'},
        'Ensemble Med. Pct. of Avg.': {'data': 'selected_years_stats'},
        'Ensemble Med. w Forecast Pct. of Avg.': {'data': 'selected_years_stats'},
        'Probability Below Normal': {'data': 'selected_years_stats'},
        'Probability Below Normal w. Forecast': {'data': 'selected_years_stats'},
        'Probability of Normal': {'data': 'selected_years_stats'},
        'Probability of Normal w. Forecast': {'data': 'selected_years_stats'},
        'Probability Above Normal': {'data': 'selected_years_stats'},
        'Probability Above Normal w. Forecast': {'data': 'selected_years_stats'},
        'Ensemble Med. Pctl.': {'data': 'selected_years_stats'},
        'Ensemble Med. Pctl. w. Forecast': {'data': 'selected_years_stats'},
        'Current Season Pctl.': {'data': 'general_stats'},
        'Forecast Pctl.': {'data': 'general_stats'},
        'Start of Season': {'data': 'general_stats'},
        'Start of Season Anomaly': {'data': 'general_stats'},
        'Forecast Start of Season': {'data': 'general_stats'},
        'Forecast Start of Season Anomaly': {'data': 'general_stats'},
    }

    # Read CSV files
    data = {}
    for key, value in data_path_relation.items():
        item = {'path': value[1], 'layer': load_layer_file(value[1])}
        add_to_project(item["layer"])
        data[key] = item
    
    # the legends, with the ones built from the data (start of season and its anomaly)
    legends = build_map_legends(dataset_properties)

    # Create vector layers
    for stat in selected_stats:
        map_clone = map_layer.clone()
        rename_layer(map_clone, suffix=f'_{display_name(stat, period_unit=dataset_properties.period_unit_id)}')
        add_to_project(map_clone)
        stat_key = attribute_style_relation[stat]['key'] if 'key' in attribute_style_relation[stat] else stat
        class_attribute = f'{os.path.splitext(os.path.basename(data[attribute_style_relation[stat]["data"]]["path"]))[0]}_{stat_key}'
        join_layers(data[attribute_style_relation[stat]['data']]['layer'], map_clone, join_field)
        
        apply_symbology(map_clone, class_attribute, qgis_symbology(legends[MAP_STAT_LEGENDS[stat]]))