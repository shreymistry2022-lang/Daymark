const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const WIDGET_PREVIEW_MAP = {
  expo_widgets_daymarktodaywidget_info: 'widget_preview_daymarktodaywidget',
  expo_widgets_smallhabitwidget_info: 'widget_preview_smallhabitwidget',
  expo_widgets_compacthabitlistwidget_info: 'widget_preview_compacthabitlistwidget',
  expo_widgets_mediumhabitwidget_info: 'widget_preview_mediumhabitwidget',
  expo_widgets_weeklyprogresswidget_info: 'widget_preview_weeklyprogresswidget',
  expo_widgets_monthlyprogresswidget_info: 'widget_preview_monthlyprogresswidget',
};

const withAndroidWidgetPreviews = (config) => {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const androidRoot = modConfig.modRequest.platformProjectRoot;
      const previewSrcDir = path.join(projectRoot, 'assets', 'widget-previews');
      const drawableDir = path.join(androidRoot, 'app/src/main/res/drawable');
      const xmlDir = path.join(androidRoot, 'app/src/main/res/xml');

      fs.mkdirSync(drawableDir, { recursive: true });

      for (const [xmlBase, drawableName] of Object.entries(WIDGET_PREVIEW_MAP)) {
        const srcPng = path.join(previewSrcDir, `${drawableName}.png`);
        const destPng = path.join(drawableDir, `${drawableName}.png`);
        if (fs.existsSync(srcPng)) {
          fs.copyFileSync(srcPng, destPng);
        }

        const xmlPath = path.join(xmlDir, `${xmlBase}.xml`);
        if (fs.existsSync(xmlPath)) {
          let xml = fs.readFileSync(xmlPath, 'utf8');
          if (!xml.includes('android:previewImage')) {
            xml = xml.replace(
              'android:widgetCategory="home_screen"',
              `android:previewImage="@drawable/${drawableName}"\n  android:widgetCategory="home_screen"`
            );
            fs.writeFileSync(xmlPath, xml, 'utf8');
          }
        }
      }

      return modConfig;
    },
  ]);
};

module.exports = withAndroidWidgetPreviews;
