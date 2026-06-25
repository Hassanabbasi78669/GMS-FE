import { Translation } from 'primeng/api';

/**
 * PrimeNG built-in UI strings (paginator, calendar, confirm/reject buttons, filter menu, empty
 * messages). Fed into PrimeNG's config via `PrimeNG.setTranslation()` so they localize alongside
 * the rest of the app whenever the language switches. Note: the `Translation` interface lives in
 * `primeng/api`; `primeng/config` re-exports only the `PrimeNG` service class.
 */

export const PRIMENG_EN: Translation = {
    accept: 'Yes',
    reject: 'No',
    choose: 'Choose',
    upload: 'Upload',
    cancel: 'Cancel',
    clear: 'Clear',
    apply: 'Apply',
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dayNamesMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    monthNames: [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ],
    monthNamesShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    today: 'Today',
    weekHeader: 'Wk',
    firstDayOfWeek: 0,
    dateFormat: 'mm/dd/yy',
    emptyMessage: 'No results found',
    emptyFilterMessage: 'No results found'
};

export const PRIMENG_AR: Translation = {
    accept: 'نعم',
    reject: 'لا',
    choose: 'اختر',
    upload: 'رفع',
    cancel: 'إلغاء',
    clear: 'مسح',
    apply: 'تطبيق',
    dayNames: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    dayNamesShort: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
    dayNamesMin: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'],
    monthNames: [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ],
    monthNamesShort: ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'],
    today: 'اليوم',
    weekHeader: 'أسبوع',
    firstDayOfWeek: 0,
    dateFormat: 'dd/mm/yy',
    emptyMessage: 'لا توجد نتائج',
    emptyFilterMessage: 'لا توجد نتائج'
};
