import 'package:flutter/material.dart';
import 'features/home/home_screen.dart';

class MedicalApp extends StatelessWidget {
  const MedicalApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Medical',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: Colors.teal),
      useMaterial3: true,
    ),
    home: const MedicalHomeScreen(),
  );
}
