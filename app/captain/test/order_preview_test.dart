import 'dart:io';
import 'dart:ui' as ui;
import 'package:captain/src/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('capture order preview', (tester) async {
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel(
            'flutter.baseflow.com/geolocator_service_updates',
          ),
          (_) async => null,
        );
    addTearDown(
      () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(
            const MethodChannel(
              'flutter.baseflow.com/geolocator_service_updates',
            ),
            null,
          ),
    );
    tester.view.physicalSize = const Size(382, 750);
    tester.view.devicePixelRatio = 1;
    await tester.runAsync(() async {
      for (final entry in {
        'Roboto': 'roboto-regular.ttf',
        'MaterialIcons': 'materialicons-regular.otf',
      }.entries) {
        if (!File(
          'D:/flutter/bin/cache/artifacts/material_fonts/${entry.value}',
          ).existsSync()) {
          continue;
          }
        final loader = FontLoader(entry.key)
          ..addFont(
            File(
              'D:/flutter/bin/cache/artifacts/material_fonts/${entry.value}',
            ).readAsBytes().then((b) => ByteData.sublistView(b)),
          );
        await loader.load();
      }
    });
    final key = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(key: key, child: const CaptainApp(showSplash: false)),
    );
    Navigator.of(
      tester.element(find.byType(Scaffold).first),
    ).pushNamed('/order_details');
    await tester.pumpAndSettle();
    await tester.runAsync(
      () => precacheImage(
        const AssetImage('assets/images/orders/delivery_header.png'),
        key.currentContext!,
      ),
    );
    await tester.pumpAndSettle();
    await tester.runAsync(() async {
      final image =
          await (key.currentContext!.findRenderObject()
                  as RenderRepaintBoundary)
              .toImage();
      final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
      await File(
        'build/order-preview.png',
      ).writeAsBytes(bytes!.buffer.asUint8List());
      image.dispose();
    });
  });
}
