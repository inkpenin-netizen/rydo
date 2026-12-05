import 'package:flutter/material.dart';
import 'app_palette.dart';
import 'features/home/home_screen.dart';

class MedicalApp extends StatelessWidget {
  const MedicalApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Medical',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppPalette.cyan,
        primary: AppPalette.navy,
        secondary: AppPalette.mint,
        surface: AppPalette.white,
        onSurface: AppPalette.ink,
      ),
      scaffoldBackgroundColor: AppPalette.surface,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppPalette.white,
        foregroundColor: AppPalette.ink,
      ),
      useMaterial3: true,
    ),
    home: const MedicalHomeScreen(),
  );
}
