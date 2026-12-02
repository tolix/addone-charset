/**
 * Локальная сборка расширения «Смена кодировки страницы» с помощью Gulp
 */

let gulp = require('gulp');
let clean = require('gulp-clean');
let zip = require('gulp-zip');

gulp.task('clean', () => {
    return gulp.src('output', {read: false, allowEmpty: true}).pipe(clean({force: true}));
});

// Копируем готовое расширение без минификации (фоновый скрипт использует современный синтаксис)
gulp.task('copy', () => {
    return gulp.src('apps/**/*').pipe(gulp.dest('output/apps'));
});

// Архив для ручной установки расширения
gulp.task('zip', () => {
    return gulp.src('output/apps/**/*')
        .pipe(zip('addone-charset.zip'))
        .pipe(gulp.dest('output'));
});

gulp.task('default', gulp.series('clean', 'copy', 'zip'));
