import 'package:flutter/material.dart';
import '../app_palette.dart';

class AuthBrand extends StatelessWidget {
  const AuthBrand({super.key});
  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.center,
    children: [
      Container(
        width: 42,
        height: 38,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(11),
          gradient: const LinearGradient(
            begin: Alignment.topRight,
            end: Alignment.bottomLeft,
            colors: [AppPalette.mint, AppPalette.cyan, AppPalette.navy],
          ),
        ),
        child: const Icon(Icons.add, color: Colors.white, size: 36),
      ),
      const SizedBox(width: 10),
      const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: 'Medi',
                  style: TextStyle(color: AppPalette.navy),
                ),
                TextSpan(
                  text: 'Route',
                  style: TextStyle(color: AppPalette.cyan),
                ),
              ],
            ),
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 25,
              height: 1,
            ),
          ),
          Text(
            'Captain App',
            style: TextStyle(color: AppPalette.navy, fontSize: 14),
          ),
        ],
      ),
    ],
  );
}
