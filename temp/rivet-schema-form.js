import inputText from '/js/components/rivet-input-text.js'
import inputTextarea from '/js/components/rivet-input-textarea.js'
import inputNumber from '/js/components/rivet-input-number.js'
import ajaxSelect from '/js/components/rivet-ajax-select.js'
import uiSelect from '/js/components/rivet-select.js'
import checkboxSelect from '/js/components/rivet-checkbox-select.js'
import markdownEditor from '/js/components/markdown-editor.js'
import callout from '/js/components/rivet-callout.js'
import accordion from '/js/components/rivet-accordion.js'
import typeahead from '/js/components/typeahead.js'
import typeaheadAjax from '/js/components/typeahead-ajax.js'
import inputDecimal from '/js/components/rivet-input-decimal.js'
import radio from '/js/components/rivet-radio.js'
import { IsNullOrEmpty } from '/js/iuf.js'
import { CreateGuid } from '/js/iuf.js'
import * as iuf from '/js/iuf.js'
import maintenanceDifferences from '/js/components/maintenance-differences.js'
import userInfo from '/js/components/user-info.js'

export default {
    name: 'SchemaForm',
    data() {
        return {
            debug: false,
            internalId: ""
        };
    },
    props: {
        schema: { type: Object, required: true },
        tag: { type: String, required: false, default: "form" },
        submitButtonText: { type: String, required: false, default: "Submit" },
        submitButtonHide: { type: Boolean, required: false, default: false },
        method: { type: String, required: false, default: "post" },
        action: { type: String, required: false },
        title: { type: String, required: false, default: "" },
        formData: { type: Object, required: true },
        parentFormData: { type: Object, required: false },
        readonly: { type: Boolean, required: false, default: false },
        formId: { type: String, required: false, default: "schema-form" },
        isDelete: { type: Boolean, required: false, default: false },
        variables: { type: Object, required: false, default: {} },
        boCompare: { type: Array, required: false, default: [] },
        showCompare: { type: Boolean, required: false, default: true },
        showUserInfo: { type: Boolean, required: false, default: false }
    },
    components: {
        inputText, inputNumber, inputTextarea, ajaxSelect, checkboxSelect, markdownEditor, callout, accordion, typeahead, typeaheadAjax, uiSelect, radio, maintenanceDifferences, userInfo, inputDecimal
    },
    mounted() {
        this.internalId = CreateGuid();
    },
    computed: {
        /*
         * Computed property of the fields for the form.
         */
        fields() {
            return this.schema.Properties;
        }
    },
    methods: {
        /*
         * Get's the type, this handles if it's a simple string or the first parameter
         * of an array.
         */
        getType(field) {
            if (Array.isArray(field.type)) {
                if (!IsNullOrEmpty(field.type[1]) && field.type[1] != "null") {
                    return field.type[1]
                }
                else if (!IsNullOrEmpty(field.type[0]) && field.type[0] != "null") {
                    return field.type[0]
                }
            }
            else {
                return field.type;
            }
        },
        /*
         * Rolls up the field format into what component should be rendered.
         */
        inputType(field) {
            if (IsNullOrEmpty(field.format)) {
                return "text";
            }
            else if (field.format === 'email') {
                return "email";
            }
            else if (field.format === 'password') {
                return "password";
            }
            else if (field.format === 'uri' || field.format === 'url') {
                return "url";
            }
            else if (field.format === "date") {
                return "date";
            }
            else {
                return "text";
            }
        },
        /*
         * If the submit button is hidden then we want to prevent the default behavior, otherwise
         * we'll let it continue.  This is used in places where the caller has their own button
         * that deals with form submisssion.
         */
        async onSubmit(e) {
            if (this.submitButtonHide) {
                e.preventDefault();
            }
        },
        /*
         * Whether or not a field should render.  This will allow for a logic condition to be
         * passed in by the JSON Schema and evalulated.
         */
        shouldRenderField(field) {
            // Render the field if there's no condition specified
            if (IsNullOrEmpty(field?.condition)) {
                return true;
            }

            // Evaluate the condition and return the result
            return eval(field.condition);
        },
        /*
         * Allows for the evaluating of JavaScript strings that will be provided by attributes
         * in the JSON Schema.
         */
        evaluateString(str) {
            if (IsNullOrEmpty(str)) {
                return;
            }

            eval(str);
        },
        /*
         * Allows for the evaluating of JavaScript strings that will be provided by attributes
         * in the JSON Schema.  Additionally this passes off a context item called 'item' that
         * the calling control can pass in.
         */
        evaluateString(str, item) {
            if (IsNullOrEmpty(str)) {
                return;
            }

            eval(str);
        },
        /*
         * If a string is null, empty or undefined.
         */
        isNullOrEmpty(item) {
            return IsNullOrEmpty(item);
        },
        isConditionallyHidden(field) {
            if ('conditionallyhidden' in field) {
                return eval(field.conditionallyhidden)
            }
        },
        /*
         * Attempts to determine if this form represents a create operation.
         */
        isCreate() {
            let id = this.formData?.Id ?? this.formData?.Code;

            // Determine if we're creating a record
            if (iuf.IsNullOrEmpty(id) || id === '00000000-0000-0000-0000-000000000000' || id === '0' || id == 0) {
                return true;
            }

            return false;
        },
        /*
         * Attempts to determine if this form represents an update operation.
         */
        isEdit() {
            let id = this.formData?.Id ?? this.formData?.Code;

            // Determine if we're creating a record
            if (iuf.IsNullOrEmpty(id) || id === '00000000-0000-0000-0000-000000000000' || id === '0' || id == 0) {
                return false;
            }

            return true;
        },
        handleSelect(selectedOptions) {
            console.log('Selected options:', selectedOptions);
            // Additional logic to handle the selection if needed
        }
    },
    watch: {
        /*
         * Code to execute if the schema for this form changes.
         */
        schema(val) {
            // If the schema changes which should only happen on the initial load then fire the
            // OnSchemaChanged event if it exists.
            if (!iuf.IsNullOrEmpty(val.OnSchemaChanged)) {
                try {
                    this.evaluateString(val?.OnSchemaChanged);
                }
                catch (error) {
                    console.error("An error occurred while executing OnSchemaChanged:", error);
                }
            }
        },
    },
    template: `
    <div>
    <component :is="tag" :method="method" :id="formId" @submit="onSubmit">
        <fieldset class="rvt-fieldset">
            <legend class="rvt-legend [ rvt-ts-18 rvt-border-bottom rvt-p-bottom-xs ]">
                <div class="rvt-flex">
                    <div class="rvt-grow-1 rvt-items-center rvt-m-right-sm">                    
                        <span class="rvt-ts-23 rvt-m-top-xs">{{title}}</span>
                        <slot name="legend-left">
                        </slot>
                    </div>
                    <div class="rvt-items-center" style="padding-bottom: 5px;">
                        <slot name="legend-right"></slot>
                    </div>
                </div>
            </legend>
            <slot name="header">
            </slot>
            <maintenance-differences v-if="showCompare" :difference-array="boCompare"></maintenance-differences>
            <user-info v-if="showUserInfo" :username="formData.Username"></user-info>

            <br/>

            <div v-for="(field, fieldName) in fields" :key="fieldName">
                <!-- Hidden -->
                <input v-if="(field.format === 'hidden' || isConditionallyHidden(field)) && shouldRenderField(field)"
                    type="hidden"
                    :name="fieldName"
                    :value="formData[fieldName]" />

                <!-- HTML display -->
                <component :is="field?.htmlTag" v-html="field?.html ?? formData[fieldName]" :class="field?.cssClass" v-else-if="field?.component === 'html' && field?.format === 'html'">
                </component>

                <markdown-editor v-else-if="(getType(field) === 'string' && field.format === 'markdown') && shouldRenderField(field)"
                    :id="fieldName"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"></markdown-editor>

                <!-- Single line textarea, not an enum -->
                <input-textarea v-else-if="(getType(field) === 'string' && field.format === 'textarea') && shouldRenderField(field)"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"
                    :max-length="field.maxLength"    
                    :placeholder="field.title"
                    :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :required="field?.required ?? false"
                    :rows="field?.rows ?? 10"
                    @blur="evaluateString(field.blur)">
                </input-textarea>

                <!-- Informational Callout -->
                <callout v-else-if="(getType(field) === 'string' && field.format === 'callout') && shouldRenderField(field)"
                    :value='formData[fieldName]'
                    :url='field?.url'
                    :variant="field?.variant ?? 'info'">
                </callout>

                <!-- Information Accordion -->
                <accordion v-else-if="(getType(field) === 'string' && field.format === 'accordion') && shouldRenderField(field)"
                    :caption="field.title">
                    <div v-html="formData[fieldName]">
                    </div>
                </accordion>

                <!-- Single line text, not an enum -->
                <input-text v-else-if="(getType(field) === 'string' && field.format !== 'enum' && isNullOrEmpty(field.format)) && shouldRenderField(field)"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"
                    :max-length="field.maxLength"    
                    :placeholder="field?.placeholder ?? field.title"
                    :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :required="field?.required ?? false"
                    @blur="evaluateString(field.blur)">
                </input-text>

                <!-- String: email, password, url, date -->
                <input-text v-else-if="(getType(field) === 'string' && field.format !== 'enum' && !isNullOrEmpty(field.format)) && shouldRenderField(field)"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"
                    :max-length="field.maxLength"    
                    :placeholder="field?.placeholder ?? field.title"
                    :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :required="field?.required ?? false"
                    :type="inputType(field)"
                    @blur="evaluateString(field.blur)">
                </input-text>

                <!-- String: Catch all -->
                <input-text v-else-if="(getType(field) === 'string' && field.format !== 'enum') && shouldRenderField(field)"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"
                    :max-length="field.maxLength"    
                    :placeholder="field?.placeholder ?? field.title"
                    :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :required="field?.required ?? false"
                    :type="inputType(field)"
                    @blur="evaluateString(field.blur)">
                </input-text>

                <!-- Number -->
                <input-number v-else-if="(getType(field) === 'integer' && field.format !== 'enum') && shouldRenderField(field)"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"
                    :placeholder="field?.placeholder ?? field.title"
                    :max="field.maximum"
                    :min="field.minimum"
                    :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :required="field?.required ?? false">
                </input-number>

                <!-- Decimal: Uses the decimal places or defaults to 2 if no value is entered. -->
                <input-decimal v-else-if="(getType(field) === 'decimal' && field.format !== 'enum') && shouldRenderField(field)"
                    :name="fieldName"
                    v-model="formData[fieldName]"
                    :label="field.title"
                    :placeholder="field?.placeholder ?? field.title"
                    :precision="field.precision"
                    :scale="field.scale"
                    :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                    :required="field?.required ?? false">
                </input-decimal>

                <!-- Bool -->
                <div v-else-if="(getType(field) === 'boolean' || getType(field) === 'bool') && shouldRenderField(field)" class="rvt-m-top-sm">
                    <div class="rvt-checkbox">
                        <input :id="fieldName + '_' + internalId" type="checkbox" v-model="formData[fieldName]" :disabled="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())" @change="evaluateString(field.change)">
                        <input type="hidden" :name="fieldName" v-model="formData[fieldName]">
                        <label :for="fieldName + '_' + internalId">{{field.title}}</label>
                    </div>
                </div>

                <!-- Get enum (select dropdown) -->
                <template v-else-if="(field.format === 'enum' && field.component ==='ajax-select') && shouldRenderField(field)">
                    <ajax-select :name="fieldName" 
                                    :id="fieldName"
                                    :label="field.title"
                                    v-model="formData[fieldName]"
                                    :url="field.url"
                                    :disabled="this.readonly || (field.readonlyOnEdit && this.isEdit())"
                                    :multiple="field?.multiple"
                                    :show-default="field?.showDefault"
                                    :show-none="field?.showNone"
                                    :extra-options="field?.extraOptions"
                                    :required="field?.required ?? false"
                                    @on-select="(item) => evaluateString(field.onSelect, item)">
                    </ajax-select>
                </template>

                <template v-else-if="(field.format === 'enum' && field.component ==='select') && shouldRenderField(field)">
                    <!-- Get enum (select dropdown) -->
                    <ui-select :name="fieldName" 
                                    :id="fieldName"
                                    :label="field.title"
                                    v-model="formData[fieldName]"
                                    :url="field.url"
                                    :value-property="field.valueProperty"
                                    :display-property="field.displayProperty"
                                    :disabled="this.readonly || (field.readonlyOnEdit && this.isEdit())"
                                    :multiple="field?.multiple"
                                    :show-default="field?.showDefault"
                                    :show-none="field?.showNone"
                                    :extra-options="field?.extraOptions"
                                    :required="field?.required ?? false"
                                    @on-select="(item) => evaluateString(field.onSelect, item)">
                    </ui-select>
                </template>

                <template v-else-if="(field.format === 'enum' && field.component ==='radio') && shouldRenderField(field)">
                    <!-- Get enum (select dropdown) -->
                    <radio :name="fieldName" 
                                    :id="fieldName"
                                    :label="field.title"
                                    v-model="formData[fieldName]"
                                    :url="field.url"
                                    :value-property="field.valueProperty"
                                    :display-property="field.displayProperty"
                                    :disabled="this.readonly || (field.readonlyOnEdit && this.isEdit())"
                                    :required="field?.required ?? false"
                                    @on-select="(item) => evaluateString(field.onSelect, item)">
                    </radio>
                </template>

                <!-- Get enum (select checkboxes) -->
                <template v-else-if="field.format === 'enum' && field.component ==='checkbox-select'">
                    <checkbox-select :name="fieldName" 
                                            :id="fieldName"
                                            :label="field.title"
                                            v-model="formData[fieldName]"
                                            :url="field.url"
                                            :sortDescending="field.sortDescending"
                                            :disabled="this.readonly || (field.readonlyOnEdit && this.isEdit())">
                    </checkbox-select>
                </template>

                <!-- Get enum (typeahead) -->
                <!-- :label="field.title" :disabled="this.readonly" -->
                <template v-else-if="(field.format === 'enum' && field.component ==='typeahead') && shouldRenderField(field)">
                    <typeahead :name="fieldName"
                                v-model="formData[fieldName]"
                                :parent-form-data="formData"
                                :label="field.title"
                                :value-property="field.valueProperty"
                                :display-property="field.displayProperty"
                                :initial-value="formData[fieldName]"
                                :initial-value-url="field?.initialValueUrl ?? ''"
                                :readonly="field.readonly || this.readonly || (field.readonlyOnEdit && this.isEdit())"
                                :url="field.url"
                                :placeholder="field.placeholder"
                                :filter="field.filter"
                                :show-list-on-focus="field.showListOnFocus === true || field.showListOnFocus === 'true'"
                                @select-item="(item) => evaluateString(field.onSelect, item)"
                                @initial-select="(item) => evaluateString(field.onInitialSelect, item)"
                                :required="field?.required ?? false">
                    </typeahead>
                </template>

                <!-- Get enum (typeahead from rest endpoint) -->
                <template v-else-if="(field.format === 'enum' && field.component ==='typeahead-ajax') && shouldRenderField(field)">
                    <typeahead-ajax :name="fieldName"
                                    v-model="formData[fieldName]"
                                    :label="field.title"
                                    :value-property="field.valueProperty"
                                    :display-property="field.displayProperty"
                                    :initial-value="formData[fieldName]"
                                    :initial-value-url="field?.initialValueUrl ?? ''"
                                    :readonly="this.readonly || field.readonly || (field.readonlyOnEdit && this.isEdit())"
                                    :required="field?.required ?? false"
                                    :clear-value-to-null="field.clearValueToNull === true || field.clearValueToNull === 'true'"
                                    :placeholder="field.placeholder"
                                    :url="(searchTerm) => field.url + '/' + searchTerm + (!isNullOrEmpty(field?.param1) && !isNullOrEmpty(formData[field.param1]) ? '/' + formData[field.param1] : '')"
                                    :minInputLength="field?.minInputLength ?? 3"
                                    @select-item="(item) => evaluateString(field.onSelect, item)">
                    </typeahead-ajax>
                </template>

                <input v-if="field.readonly || this.readonly"
                    type="hidden"
                    :name="fieldName"
                    :value="formData[fieldName]"
                        />                    
            </div>

            <slot name="footer">
            </slot>

            <slot name="default">
            </slot>
            <div class="rvt-m-bottom-sm" v-if="(!readonly && !submitButtonHide)">
                <button class="rvt-button rvt-m-top-sm rvt-button--full-width">{{submitButtonText}}</button>
            </div>
        </fieldset>

    </component>
    <div v-if="debug">
<h2>props:</h2>
        <pre class="iuf-code">
action={{this.action}}
readonly={{this.readonly}}
        </pre>
        <h2>formData:</h2>
        <pre class="iuf-code">
{{formData}}
        </pre>

        <h2>Form Variables:</h2>
        <pre class="iuf-code">
{{variables}}
        </pre>

        <h2>JSON Schema:</h2>
        <pre class="iuf-code">
{{schema}}
        </pre>

        <h2>parentFormData:</h2>
        <pre class="iuf-code">
{{parentFormData}}
        </pre>
    </div>
    </div>
    `
};