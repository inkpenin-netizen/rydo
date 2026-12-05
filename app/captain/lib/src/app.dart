import 'package:flutter/material.dart';
import 'features/home/home_screen.dart';

class CaptainApp extends StatelessWidget {
  const CaptainApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Captain',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo),
      useMaterial3: true,
    ),
    home: const CaptainHomeScreen(),
  );
}
