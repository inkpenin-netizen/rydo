import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/services.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:captain/src/core/delivery_offer_card.dart';
void main() {
 testWidgets('preview', (tester) async {
  tester.view.physicalSize = const Size(390, 480); tester.view.devicePixelRatio = 1;
  final font = FontLoader('Roboto')..addFont(Future.value(ByteData.sublistView(File('C:/Windows/Fonts/arial.ttf').readAsBytesSync())));
  await tester.runAsync(() => font.load());
  final key = GlobalKey();
  await tester.pumpWidget(MaterialApp(home: RepaintBoundary(key: key, child: Scaffold(backgroundColor: const Color(0xff677080), body: Align(alignment: Alignment.bottomCenter, child: DeliveryOfferCard(order: {'id':'preview', 'fee':65.99, 'deliveryRouteKm':2.4, 'expiresAt':DateTime.now().add(const Duration(seconds:30)).toIso8601String(), 'store':{'name':'Test pickup'}, 'customer':{'area':'Test pickup, Erode'}}, onAccept:(){}, onMinimize:(){}))))));
  await tester.pump();
  await tester.runAsync(() async {
   final image = await (key.currentContext!.findRenderObject() as RenderRepaintBoundary).toImage(pixelRatio: 2);
   final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
   await File('build/offer-preview.png').writeAsBytes(bytes!.buffer.asUint8List());
  });
  await tester.pumpWidget(const SizedBox());
 });
}


