
import os
from typing import Callable, List, Optional

from qgis.PyQt import uic
from qgis.PyQt.QtWidgets import (
    QDialog,
    QCheckBox,
    QFrame,
    QGridLayout,
    QScrollArea,
    QStyle,
)

from .smpgCore.utils import startswith_substring

YEAR_SELECTION_DIALOG_CLASS, _ = uic.loadUiType(os.path.join(
    os.path.dirname(__file__), 'ui/year_selection_dialog.ui'))

# The largest share of the screen the dialog's list takes before it scrolls
MAX_LIST_SCREEN_SHARE = (0.8, 0.6)

class YearSelectionDialog(QDialog, YEAR_SELECTION_DIALOG_CLASS):
    """A dialog box for selecting items from a list of checkboxes: the years, or the places
    (see SMPGDialog). The "years" in its names are its items.

    Attributes:
        select_all_state (bool): The state of the "select all" checkbox.
        year_combo_boxes (list[QCheckBox]): A list of checkboxes for each item.
        selected_years (list[str]): The selected items; None selects them all.
    """
    def __init__(self, parent=None, title: Optional[str] = None, columns: int = 10,
                 is_selected: Optional[Callable[[List[str], str], bool]] = None):
        """Constructor.

        Args:
            parent: The parent widget.
            title (str, optional): The window's title; the .ui file's ("Year Selection") if None.
            columns (int): The checkboxes per row.
            is_selected (Callable, optional): Whether an item is among the selected ones, from the
                selected list and the item's text. By default, the years': a year is selected when
                a selected year starts with its first 4 characters (so "1990" matches
                "1990-1991" when the seasons cross years).
        """
        super(YearSelectionDialog, self).__init__(parent)
        self.setupUi(self)

        self.setModal(True)
        if title is not None:
            self.setWindowTitle(title)
        self.columns = columns
        self.is_selected = is_selected or (lambda selected, text: startswith_substring(selected, text[:4]))

        self.yearsScrollArea: QScrollArea
        self.yearsFrame: QFrame
        self.yearsLayout: QGridLayout
        self.selectAllCheckBox: QCheckBox
        self.select_all_state = False
        self.year_combo_boxes: list[QCheckBox] = []
        self.selected_years: list[str] = []

        self.selectAllCheckBox.clicked.connect(self.select_all_cb_event)

    def updateYearsList(self, year_list):
        """Updates the list of items in the dialog box.

        Args:
            year_list (list): A list of items to display.
        """
        self.clear_years_layout()
        self.selectAllCheckBox.setChecked(False)
        cb_list = []
        col_n = 0
        row_n = 0
        for year in year_list:
            check_box = QCheckBox(year)
            check_box.clicked.connect(self.year_combo_boxes_changed)
            self.yearsLayout.addWidget(check_box, row_n, col_n)
            cb_list.append(check_box)
            col_n += 1
            if col_n == self.columns:
                row_n += 1
                col_n = 0
        self.year_combo_boxes = cb_list
        self.fit_list_to_items()

    def fit_list_to_items(self):
        """Sizes the list to its checkboxes, up to a share of the screen (see
        MAX_LIST_SCREEN_SHARE); a longer list scrolls."""
        hint = self.yearsFrame.sizeHint()
        available = self.screen().availableGeometry()
        max_width = int(available.width() * MAX_LIST_SCREEN_SHARE[0])
        max_height = int(available.height() * MAX_LIST_SCREEN_SHARE[1])
        # a list taller than the space has a vertical scroll bar, which takes width
        scroll_bar = self.style().pixelMetric(QStyle.PM_ScrollBarExtent) if hint.height() > max_height else 0
        self.yearsScrollArea.setMinimumSize(min(hint.width() + scroll_bar, max_width),
                                            min(hint.height(), max_height))
        self.adjustSize()
    
    def select_all_cb_event(self):
        """
        Toggles the state of all year selection boxes when the "select all" 
        checkbox is clicked.
        """
        for cb in self.year_combo_boxes:
            cb.setChecked(self.selectAllCheckBox.isChecked())

    def update_selection(self):
        """
        Updates the state of the selection boxes based on the selected
        items attribute.
        """
        are_all_checked = True
        for cb in self.year_combo_boxes:
            if self.selected_years is None or self.is_selected(self.selected_years, str(cb.text())):
                cb.setChecked(True)
            else:
                cb.setChecked(False)
                are_all_checked &= False
        self.selectAllCheckBox.setChecked(are_all_checked)

    def accept(self) -> None:
        """Saves the selected items when the dialog box is accepted."""
        self.selected_years = []
        for cb in self.year_combo_boxes:
            if cb.isChecked():
                self.selected_years.append(cb.text())
        self.select_all_state = self.selectAllCheckBox.isChecked()
        super(YearSelectionDialog, self).accept()

    def reject(self) -> None:
        """
        Reverts the state of the year selection boxes when the dialog box is 
        rejected.
        """
        self.update_selection()
        super(YearSelectionDialog, self).reject()

    def year_combo_boxes_changed(self):
        """
        Toggles the state of the "select all" checkbox when any year selection 
        box is changed.
        """
        for cb in self.year_combo_boxes:
            if cb.isChecked() == False:
                self.selectAllCheckBox.setChecked(False)
                return
        self.selectAllCheckBox.setChecked(True)

    def clear_years_layout(self):
        """Clears the layout of year selection boxes."""
        while self.yearsLayout.count():
            child = self.yearsLayout.takeAt(0)
            if child.widget():
                child.widget().deleteLater()