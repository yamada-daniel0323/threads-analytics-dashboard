import { NextResponse } from 'next/server';

// GET - CSVテンプレートダウンロード
export async function GET() {
  try {
    // CSVテンプレートの内容
    const csvContent = `keyword,description
"テクノロジー","技術関連のキーワード"
"AI","人工知能関連"
"プログラミング","開発関連"
"デザイン","デザイン関連"
"マーケティング","マーケティング関連"`;

    // CSVファイルとしてレスポンスを返す
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="keywords_template.csv"',
        'Cache-Control': 'no-cache'
      }
    });
  } catch (error) {
    console.error('CSV template download error:', error);
    return NextResponse.json(
      { success: false, error: 'テンプレートのダウンロードに失敗しました' },
      { status: 500 }
    );
  }
}