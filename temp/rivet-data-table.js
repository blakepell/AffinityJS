import { IsEmpty } from '/js/iuf.js'
import { HttpGet } from '/js/iuf.js'
import { IsNullOrEmpty } from '/js/iuf.js'
import * as iuf from '/js/iuf.js'

/*
 * Rivet Data Table
 *
 * Custom Emitted Events: onRowClick, onRowExpanded, onCellClick, onFilterChanged, onColumnSort
 * Custom Provided Events: onOptions, onAddNew
 * Custom Slots: toolbar-left, toolbar-right, toolbar-buttons, criteria, row-header, row-detail, col1 (co2, col3, col4, ...)
 *
 */
export default {
    name: 'DataList',
    props: {
        dataList: { type: Array, required: true },
        columns: { type: Array, required: false },
        headers: { type: Array, required: false },
        caption: { type: String, required: false },
        pageSize: { type: Number, required: false, default: 10 },   // Import that this is passed in with :page-size otherwise it will be converted to a string.
        filterVisible: { type: Boolean, required: false, default: true },
        detailUrl: { type: String, required: false },
        detailKey: { type: String, required: false },
        onOptionsOk: { type: Function, required: false },
        onAddNew: { type: Function, required: false },
        bulkLoad: { type: Function, required: false, default: null },
        onRefresh: { type: Function, required: false },
        rowHover: { type: Boolean, required: false, default: false },
        hideNoResults: { type: Boolean, required: false, default: false },
        hideFilter: { type: Boolean, required: false, default: false }
    },
    emits: ["onRowClick", "onRowExpanded", "onCellClick", "onFilterChanged", "onColumnSort"],
    inject: [
        'rowProcessor'
    ],
    data() {
        return {
            debug: false,
            currentPage: 1, // The page the user is currently on.
            pagerList: [1], // The amount of pages for the current data list.
            rows: [], // The single page of rows that are constructed (and discarded after the page changes)
            rowsDetailVisible: [], // If a given row is currently visible or not, used to expand and collapse rows.
            sortOrder: 'asc',
            debounceTimeout: null,
            debounceTimeoutMilliseconds: 500, // Time in milliseconds the component waits before filtering.
            isLoading: false,
            headerNames: []
        }
    },
    mounted() {
        // Update the pager on the initial load of data if there is any.
        this.updatePager();
        if (this.headers) {
            this.headerNames = this.headers
        } else {
            this.headerNames = this.columns
        }
    },
    methods: {
        /*
         * Shows the options modal dialog.
         */
        showOptions(event) {
            this.$refs["optionsDialog"].open();

            // Prevent the default or the propagation otherwise the click that shows the event
            // will also cause Rivet to hide the dialog.
            event.stopPropagation();
            event.preventDefault();
        },
        /*
         * Closes the options modal dialog and fires the onOptionOk() method from the caller.
         */
        optionsOk(event) {
            this.$refs["optionsDialog"].close();

            // Prevent the default or the propagation otherwise the click that shows the event
            // will also cause Rivet to hide the dialog.
            event.stopPropagation();
            event.preventDefault();

            // Fire the provided Ok method from the caller to handle an options change.
            this.onOptionsOk();
        },
        gotoFirstPage() {
            this.currentPage = 1;
            this.updatePager();
        },
        gotoLastPage() {
            if (this.dataList != null && this.dataList.length === 0) {
                return;
            }

            this.currentPage = this.pageCount;
            this.updatePager();
        },
        gotoNextPage() {
            if (this.dataList != null && this.dataList.length === 0) {
                return;
            }

            if (this.currentPage < this.pageCount) {
                this.currentPage++;
                this.updatePager();
            }
        },
        gotoPreviousPage() {
            if (this.dataList != null && this.dataList.length === 0) {
                return;
            }

            if (this.currentPage > 1) {
                this.currentPage--;
                this.updatePager();
            }
        },
        gotoPage(pageNumber) {
            if (pageNumber === 0 || pageNumber === this.currentPage) {
                return;
            }

            if (pageNumber >= 0 && pageNumber <= this.pageCount) {
                this.currentPage = pageNumber;
                this.updatePager();
            }
        },
        /*
         * Updates the pager: After the pager is updated the updateRows() is called
         * which will display the slice of rows that get displayed on the screen.
         */
        updatePager() {
            this.pagerList = [];

            for (let i = this.currentPage - 4; i <= this.currentPage; i++) {
                if (i <= 0) {
                    this.pagerList.push(0);
                } else {
                    this.pagerList.push(i);
                }
            }

            for (let i = this.currentPage + 1; i <= this.currentPage + 4; i++) {
                if (i <= this.pageCount) {
                    this.pagerList.push(i);
                } else {
                    this.pagerList.push(0);
                }
            }

            this.updateRows();
        },
        /*
         * When a row is clicked: The internal code that needs to run here and then bubbling
         * that event up to the caller.  If the row is being expanded to show the detail instead
         * of collapsed then fire that event as well.  If a row detail URL was provided then
         * construct that route and retrieve any data from it to also return.
         */
        async onRowClick(row, index) {
            let show = !this.rowsDetailVisible[index];

            if (show) {
                // If a detail URL was specified call it and attach the results to the row.
                if (!IsNullOrEmpty(this.detailUrl)) {
                    let url = this.detailUrl;

                    if (!IsNullOrEmpty(this.detailKey)) {
                        url += `?${this.detailKey}=`;

                        if (IsNullOrEmpty(row[this.detailKey])) {
                            console.log(`The row did not contain a detail key for ${this.detailKey}`);
                        }

                        url += row[this.detailKey];
                    }

                    // Attach any object or value returned as the RowDetail.
                    row.RowDetail = await HttpGet(url);
                }

                this.$emit('onRowExpanded', row);
            }

            this.rowsDetailVisible[index] = show;
            this.$emit('onRowClick', row);
        },
        /*
         * When a row is clicked: The internal code that needs to run here and then bubbling
         * that event up to the caller.  This will not fire for the row header column.
         */
        onCellClick(row, rowIndex, cell) {
            this.onRowClick(row, rowIndex);
            this.$emit('onCellClick', row, cell);
        },
        /*
         * Highlights the current page using Rivet's pager.
         */
        ariaCurrentPage(comparisonValue) {
            if (this.currentPage === comparisonValue) {
                return "page";
            }

            return null;
        },
        /*
         * Displays the current page on the pager if it is a valid page.  If the page is
         * greater than the max length of the list or less than zero ... will be displayed
         * as a way to keep the pager cells all in the same place where the current page
         * is in the center.
         */
        pagerPageDisplay(pageNumber) {
            if (pageNumber <= 0) {
                return "...";
            }
            else {
                return pageNumber;
            }
        },
        /*
         * Updates the rows array that is what is visible on the screen from the page that
         * the user is currently on.  This array should only ever hold a page size's worth
         * of records.
         */
        async updateRows() {
            let row = [];

            let firstRecord = 0;
            let lastRecord = 0;

            firstRecord = (this.currentPage - 1) * this.pageSize;
            lastRecord = ((this.currentPage - 1) * this.pageSize) + this.pageSize;

            for (let i = firstRecord; i < lastRecord; i++) {
                var rowRender = Object.assign({}, this.dataList[i]);

                if (this.rowProcessor) {
                    await this.rowProcessor(rowRender);
                }

                if (rowRender == null || IsEmpty(rowRender)) {
                    continue;
                }

                row.push(rowRender);
            }

            // Page has changed, collapse all the rows.
            this.collapseRowDetails();

            // Set the visible rows
            this.rows = row;
        },
        /*
         * Emits a column sort request.
         */
        onColumnSort(column) {
            if (this.sortOrder === "asc") {
                this.sortOrder = "desc";
            } else {
                this.sortOrder = "asc";
            }

            this.$emit('onColumnSort', column, this.sortOrder);
            this.gotoFirstPage();
        },
        /*
         * Collapses all of the row's detail (only on the visible screen).
         */
        collapseRowDetails() {
            for (var i = 0; i < this.pageSize; i++) {
                this.rowsDetailVisible[i] = false;
            }
        },
        /*
         * Clears the filter when escape is pressed.
         */
        async filterKeyDownEscape(target) {
            target.value = "";

            await this.$emit('onFilterChanged', "", []);

            this.currentPage = 1;
            this.updatePager();

            console.log(target);
        },
        /*
         * A specified delay on the filter before the event that it's changed is fired.  This
         * will help save processing filter changes while the user is still typing.  This needs
         * to run an await on the timeout running the event so that it waits and things can fire
         * in the proper order.
         */
        debounceFilter(filterValue) {
            if (this.debounceTimeout !== undefined && this.debounceTimeout !== null) {
                clearTimeout(this.debounceTimeout);
            }

            this.debounceTimeout = setTimeout(async () => {

                await this.$emit('onFilterChanged', filterValue);

                this.currentPage = 1;
                this.updatePager();

            }, this.debounceTimeoutMilliseconds);
        }
    },
    watch: {
        /*
         * Watches the length of the underlying dataset which should be bound from a
         * parent app.  When this changes we want to update the pager and the rows
         * on the screen.  dataList.length caused a bug where if the same number of
         * results came back this wouldn't update.
         */
        'dataList': function (newVal, oldVal) {
            this.currentPage = 1;
            this.updatePager();
            this.updateRows();
        }
    },
    computed: {
        /*
         * The page count of the current data set.
         */
        pageCount() {
            return Math.ceil(this.dataList.length / this.pageSize);
        },
        /*
         * The current count of all records in the current data set.
         */
        recordCount() {
            return this.dataList.length;
        },
        /*
         * If a lot for the row header was provided and should be rendered in the template.
         */
        rowHeaderVisible() {
            return this.$slots.rowheader;
        }
    },
    template: `
    <!-- Toolbar: Slot -->
    <div class="rvt-flex">
        <div class="rvt-grow-1 rvt-items-center rvt-m-right-sm">
            <span class="rvt-ts-md rvt-m-top-xs">{{caption}}</span>
            <slot name="toolbar-left">
            </slot>
        </div>
        <div class="rvt-items-center" style="padding-bottom: 5px;">
            <slot name="toolbar-right"></slot>
            <div class="rvt-button-group">
                <slot name="toolbar-buttons"></slot>

                <button type="button" class="rvt-button rvt-button--secondary" @click="onRefresh" v-if="onRefresh" style="margin-right: .3rem;">
                    <rvt-icon name="sync" title="Refresh"></rvt-icon>
                    <span class="rvt-m-left-xs">Refresh</span>
                </button>
                <button type="button" class="rvt-button rvt-button--secondary" @click="showOptions($event)" v-if="onOptionsOk" style="margin-right: .3rem;">
                    <rvt-icon name="settings" title="Options"></rvt-icon>
                    <span class="rvt-m-left-xs">Options</span>
                </button>
                <button type="button" class="rvt-button rvt-button--secondary" @click="onAddNew" v-if="onAddNew" style="margin-right: 5px;">
                    <rvt-icon name="plus-circle" title="Add New"></rvt-icon>
                    <span class="rvt-m-left-xs">Add New</span>
                </button>
                <button type="button" class="rvt-button rvt-button--secondary" @click="bulkLoad" v-if="bulkLoad" style="margin-right: 5px;">
                    <rvt-icon name="plus-circle" title="Bulk Load"></rvt-icon>
                    <span class="rvt-m-left-xs">Bulk Load</span>
                </button>
                <button type="button" class="rvt-button rvt-button--secondary" @click="gotoPreviousPage()" style="margin-right: 5px;">
                    <rvt-icon name="chevron-left" title="Goto Previous Page"></rvt-icon>
                </button>

                <button type="button" class="rvt-button rvt-button--secondary" @click="gotoNextPage()">
                    <rvt-icon name="chevron-right" title="Goto Next Page"></rvt-icon>
                </button>
            </div>
        </div>
    </div>

    <!-- Toolbar: Filter and Results -->
    <div class="rvt-flex rvt-p-tb-sm rvt-p-lr-xxs rvt-border-top rvt-border-bottom" v-if="!this.hideFilter">
        <div class="rvt-flex rvt-items-center rvt-grow-1">
            <input type="text"
                    class="rvt-text-input"
                    placeholder="Filter" 
                    autofocus
                    v-if="filterVisible === null || filterVisible === undefined || filterVisible"
                    v-on:keydown.esc="filterKeyDownEscape($event.target)"
                    @input="this.debounceFilter($event.target.value)" />
            <div class="rvt-loader rvt-loader--sm rvt-m-lr-xs" aria-label="Content loading" v-if="isLoading"></div>
        </div>
        <div class="rvt-flex rvt-items-center rvt-grow-1 rvt-justify-end rvt-m-left-md" v-if="pageCount > 0">
            <span>{{recordCount.toLocaleString()}} records found (Page {{currentPage.toLocaleString()}} of {{pageCount.toLocaleString()}})</span>
        </div>
        <div class="rvt-flex rvt-items-center rvt-grow-1 rvt-justify-end rvt-m-left-md" v-else>
            No records found.
        </div>
    </div>

    <slot name="criteria">
        <!-- Criteria -->
    </slot>

    <slot name="recentsearch">
        <!-- Recent Searches -->
    </slot>

    <!-- Alert -->
    <div class="rvt-card rvt-card--raised rvt-c-card--dont [ rvt-m-bottom-md rvt-grow-1 ] rvt-m-tb-xs" v-if="pageCount == 0 && !this.isLoading && !this.hideNoResults" style="margin-top: 15px !important;">
        <div class="rvt-flex rvt-items-center rvt-bg-orange-000 rvt-color-orange-500 rvt-p-tb-md rvt-p-lr-md">
            <svg class="rvt-m-right-xs" width="20" height="20" viewBox="0 0 16 16">
                <g fill="currentColor">
                    <path d="M8,0a8,8,0,1,0,8,8A8,8,0,0,0,8,0ZM8,14a6,6,0,1,1,6-6A6,6,0,0,1,8,14Z"></path>
                    <path d="M10.83,5.17a1,1,0,0,0-1.41,0L8,6.59,6.59,5.17A1,1,0,0,0,5.17,6.59L6.59,8,5.17,9.41a1,1,0,1,0,1.41,1.41L8,9.41l1.41,1.41a1,1,0,0,0,1.41-1.41L9.41,8l1.41-1.41A1,1,0,0,0,10.83,5.17Z"></path>
                </g>
            </svg>
            <h2 class="rvt-ts-23 rvt-text-medium">No Results</h2>
        </div>
        <div class="rvt-p-all-md rvt-prose">
            <ul>
                <li>There are no results, please initiate a search or refine your filter.</li>
            </ul>
        </div>
    </div>

    <!-- DataTable -->
    <table class="rvt-table-stripes rvt-table-compact rvt-table-cells"
           :class="{ 'rvt-table-hover': rowHover }"
           v-if="pageCount > 0">
      <caption class="rvt-sr-only">{{caption}}</caption>
      <thead>
        <tr>
          <th v-if="rowHeaderVisible" style="width: 0.1%; white-space: nowrap;"></th>
          <th v-for="(column, index) in columns" scope="col" @click="onColumnSort(column)" style="cursor: pointer;">{{headerNames[index]}}</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="(row, rowIndex) in rows">
            <tr style="cursor: pointer;">
                <td v-if="rowHeaderVisible">
                    <slot name="rowheader" :row="row" :index="rowIndex"></slot>
                </td>

                <!-- Cells -->
                <template v-for="(columnName, columnIndex) in columns">
                    <td @click="this.onCellClick(row, rowIndex, row[columnName])" v-if="columns.includes(columnName)">
                        <!-- If there is a defined slot to format a cell, call it, otherwise just show the data -->
                        <template v-if="!!$slots['col' + columnIndex]">
                            <slot :name="'col' + columnIndex" :row="row" :rowIndex="rowIndex" :columnIndex="columnIndex"></slot>
                        </template>
                        <template v-else>
                            <span v-html="row[columnName]"></span>
                        </template>
                    </td>
                </template>
            </tr>
            <Transition name="fade">
                <tr v-if="rowsDetailVisible[rowIndex]">
                    <td v-if="rowHeaderVisible">
                    </td>
                    <td :colspan="Object.keys(row).length">
                        <slot name="rowdetail" :row="row" :index="rowIndex"></slot>
                    </td>
                </tr>
            </Transition>
        </template>
      </tbody>
    </table>

    <!-- Pagination -->
    <div class="rvt-flex rvt-justify-space-between" v-if="pageCount > 0">
        <div><!-- Leave --></div>
        <div class="rvt-p-tb-sm">
            <nav role="navigation" aria-label="More pages of items">
                <ul class="rvt-pagination">
                    <li class="rvt-pagination__item" aria-label="No previous pages">  
                        <a href="#"  @click="gotoFirstPage()" aria-label="Go to first page">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
                            <g fill="currentColor">
                            <path d="M13,13.8a1,1,0,0,1-.77-.36L8.37,8.8a1.25,1.25,0,0,1,0-1.61l3.86-4.64a1,1,0,0,1,1.54,1.28L10.3,8l3.47,4.16A1,1,0,0,1,13,13.8ZM9.91,8.47h0Zm0-1h0Z"/>
                            <path d="M7,13.8a1,1,0,0,1-.77-.36L2.37,8.8a1.25,1.25,0,0,1,0-1.61L6.23,2.56A1,1,0,0,1,7.77,3.84L4.3,8l3.47,4.16A1,1,0,0,1,7,13.8ZM3.91,8.47h0Zm0-1h0Z"/>
                            </g>
                        </svg>
                        </a>
                    </li>
                    <li class="rvt-pagination__item">
                    <a href="#" @click="gotoPreviousPage()" aria-label="Go to previous page">
                        <svg width="16" height="16" viewBox="0 0 16 16">
                        <path fill="currentColor" d="M10.5,15a1,1,0,0,1-.77-.36L4.87,8.8a1.25,1.25,0,0,1,0-1.61L9.73,1.36a1,1,0,0,1,1.54,1.28L6.8,8l4.47,5.36A1,1,0,0,1,10.5,15ZM6.41,8.47h0Zm0-1h0Z"/>
                        </svg>
                    </a>
                    </li>
                    <li class="rvt-pagination__item" v-for="pagerPage in pagerList">
                        <a href="#0" aria-label="Page {{pagerPage}}" :aria-current="ariaCurrentPage(pagerPage)" @click="gotoPage(pagerPage)">{{pagerPageDisplay(pagerPage)}}</a>
                    </li>
                    <li class="rvt-pagination__item">
                    <a href="#" @click="gotoNextPage()" aria-label="Go to next page">
                        <svg width="16" height="16" viewBox="0 0 16 16">
                        <path fill="currentColor" d="M5.5,15a1,1,0,0,1-.77-1.64L9.2,8,4.73,2.64A1,1,0,0,1,6.27,1.36L11.13,7.2a1.25,1.25,0,0,1,0,1.61L6.27,14.64A1,1,0,0,1,5.5,15ZM9.6,8.48h0Zm0-1h0Z"/>
                        </svg>
                    </a>
                    </li>
                    <li class="rvt-pagination__item">
                    <a href="#" @click="gotoLastPage()" aria-label="Go to last page">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
                        <g fill="currentColor">
                            <path d="M3,13.8a1,1,0,0,1-.77-1.64L5.7,8,2.23,3.84A1,1,0,0,1,3.77,2.56L7.63,7.2a1.25,1.25,0,0,1,0,1.61L3.77,13.44A1,1,0,0,1,3,13.8ZM6.1,8.48h0Zm0-1h0Z"/>
                            <path d="M9,13.8a1,1,0,0,1-.77-1.64L11.7,8,8.23,3.84A1,1,0,0,1,9.77,2.56L13.63,7.2a1.25,1.25,0,0,1,0,1.61L9.77,13.44A1,1,0,0,1,9,13.8Zm3.1-5.32h0Zm0-1h0Z"/>
                        </g>
                        </svg>
                    </a>
                    </li>
                </ul>
            </nav>
        </div>
        <div><!-- Leave --></div>
    </div>

    <!-- Options Dialog -->
    <div ref="optionsDialog" class="rvt-dialog" id="options-dialog" role="dialog" tabindex="-1"
        aria-labelledby="dialog-title" aria-describedby="dialog-description" data-rvt-dialog="dialog-example"
        data-rvt-dialog-modal data-rvt-dialog-darken-page data-rvt-dialog-disable-page-interaction hidden>
        <header class="rvt-dialog__header">
            <h1 class="rvt-dialog__title" id="dialog-title">Options</h1>
        </header>
        <div class="rvt-dialog__body">
            <slot name="options">
            </slot>
        </div>
        <div class="rvt-dialog__controls">
            <button type="button" class="rvt-button" role="button" @click="optionsOk($event)">
                <span>OK</span>
            </button>
            <button type="button" class="rvt-button rvt-button--secondary" data-rvt-dialog-close="dialog-example"
                role="button">
                <span>Cancel</span>
            </button>
        </div>
        <button class="rvt-button rvt-button--plain rvt-dialog__close" data-rvt-dialog-close="dialog-example" role="button">
            <span class="rvt-sr-only">Close</span>
            <rvt-icon name="close" title="Close"></rvt-icon>
        </button>
    </div>

    <pre v-if="debug">
        {{rows}}
    </pre>
    `
};