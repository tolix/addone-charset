/**
 * Сборка расширения «Смена кодировки страницы» с помощью Gulp
 */

let gulp = require('gulp');

let clean = require('gulp-clean');
let copy = require('gulp-copy');
let zip = require('gulp-zip');
let uglifyjs = require('gulp-uglify-es').default;
let uglifycss = require('gulp-uglifycss');
let htmlmin = require('gulp-htmlmin');
let jsonmin = require('gulp-jsonminify');
let fs = require('fs');
let through = require('through2');
let path = require('path');
let pretty = require('pretty-bytes');
let shell = require('shelljs');

gulp.task('clean', () => {
    return gulp.src('output', {read: false, allowEmpty: true}).pipe(clean({force: true}));
});

gulp.task('copy', () => {
    return gulp.src(['apps/**/*.{gif,png,jpg,jpeg,cur}', '!apps/static/screenshot/**/*']).pipe(copy('output'));
});

gulp.task('json', () => {
    return gulp.src('apps/**/*.json').pipe(jsonmin()).pipe(gulp.dest('output/apps'));
});

gulp.task('html', () => {
    return gulp.src('apps/**/*.html').pipe(htmlmin({collapseWhitespace: true})).pipe(gulp.dest('output/apps'));
});

// Объединение и минификация JS
gulp.task('js', () => {
    let jsMerge = () => {
        return through.obj(function (file, enc, cb) {
            let contents = file.contents.toString('utf-8');

            let merge = (fp, fc) => {
                return fc.replace(/__importScript\(\s*(['"])([^'"]*)\1\s*\)/gm, function (frag, $1, mod) {
                    let mp = path.resolve(fp, '../' + mod + (/\.js$/.test(mod) ? '' : '.js'));
                    let mc = fs.readFileSync(mp).toString('utf-8');
                    return mc + ' ; ';
                });
            };

            contents = merge(file.path, contents);
            file.contents = Buffer.from(contents);
            this.push(file);
            return cb();
        })
    };

    return gulp.src('apps/**/*.js').pipe(jsMerge()).pipe(uglifyjs()).pipe(gulp.dest('output/apps'));
});

// Объединение и минификация CSS
gulp.task('css', () => {

    let cssMerge = () => {
        return through.obj(function (file, enc, cb) {
            let contents = file.contents.toString('utf-8');

            let merge = (fp, fc) => {
                return fc.replace(/\@import\s+(url\()?\s*(['"])([^'"]*)\2\s*(\))?\s*;?/gm, function (frag, $1, $2, mod) {
                    let mp = path.resolve(fp, '../' + mod + (/\.css$/.test(mod) ? '' : '.css'));
                    let mc = fs.readFileSync(mp).toString('utf-8');
                    return merge(mp, mc);
                });
            };

            contents = merge(file.path, contents);
            file.contents = Buffer.from(contents);
            this.push(file);
            return cb();
        })
    };

    return gulp.src('apps/**/*.css').pipe(cssMerge()).pipe(uglifycss()).pipe(gulp.dest('output/apps'));
});

// Упаковка в архивы для Chrome, Edge и Firefox
gulp.task('zip', () => {

    let pathOfMF = './output/apps/manifest.json';
    let manifest = require(pathOfMF);

    manifest.name = manifest.name.replace('-Dev', '');
    manifest.homepage_url = 'https://github.com/tolix/addone-charset';
    fs.writeFileSync(pathOfMF, JSON.stringify(manifest));

    // ============ Архив для Chrome ================================================
    shell.exec('cd output/ && rm -rf addone-charset-chrome.zip && zip -r addone-charset-chrome.zip apps/ > /dev/null');

    // ============ Архив для Edge ===================================================
    shell.exec('cd output/ && rm -rf apps-Edge && cp -r apps/ apps-Edge');
    pathOfMF = './output/apps-Edge/manifest.json';
    manifest = require(pathOfMF);
    delete manifest.update_url;
    fs.writeFileSync(pathOfMF, JSON.stringify(manifest));
    shell.exec('cd output/ && rm -rf addone-charset-edge.zip && zip -r addone-charset-edge.zip apps-Edge/ > /dev/null');

    // ============ Архив для Firefox ================================================
    shell.exec('cd output/ && rm -rf apps-Firefox && cp -r apps/ apps-Firefox');
    pathOfMF = './output/apps-Firefox/manifest.json';
    manifest = require(pathOfMF);
    delete manifest.update_url;
    manifest.applications = {
        "gecko": {
            "id": "addone-charset@tolix",
            "strict_min_version": "57.0"
        }
    };
    manifest.version = manifest.version.replace(/\./, '') + 'stable';
    fs.writeFileSync(pathOfMF, JSON.stringify(manifest));
    shell.exec('cd output/apps-Firefox && rm -rf ../addone-charset-firefox.xpi && zip -r ../addone-charset-firefox.xpi ./ > /dev/null');

    // Размер архива
    let size = fs.statSync('output/addone-charset-chrome.zip').size;
    size = pretty(size);

    console.log('\n\n================================================================================');
    console.log('    Текущая версия:', manifest.version, '\tРазмер:', size);
    console.log('    Публикация в Chrome Web Store:');
    console.log('           https://chrome.google.com/webstore/devconsole\n');
    console.log('    Публикация в Microsoft Edge Add-ons:');
    console.log('           https://partner.microsoft.com/dashboard/microsoftedge/overview\n');
    console.log('    Публикация в Firefox Add-ons:');
    console.log('           https://addons.mozilla.org/ru/developers/addon/\n');
    console.log('================================================================================\n\n');

});

// Сборщик
gulp.task('default', gulp.series('clean', gulp.parallel('copy', 'css', 'js', 'html', 'json'), 'zip'));
