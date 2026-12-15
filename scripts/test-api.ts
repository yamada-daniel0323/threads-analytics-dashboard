async function testAPI() {
  try {
    const response = await fetch('http://localhost:3001/api/threads-profiles?page=1&limit=25');
    const data = await response.json();
    
    console.log('APIレスポンス:');
    console.log(`ステータス: ${response.status}`);
    console.log(`プロフィール数: ${data.profiles?.length || 0}`);
    console.log(`総件数: ${data.pagination?.totalCount || 0}`);
    console.log(`総ページ数: ${data.pagination?.totalPages || 0}`);
    console.log(`現在のページ: ${data.pagination?.currentPage || 0}`);
    console.log(`次のページあり: ${data.pagination?.hasNext || false}`);
    console.log(`前のページあり: ${data.pagination?.hasPrev || false}`);
    
    if (data.profiles && data.profiles.length > 0) {
      console.log('\n最初の3件のプロフィール:');
      data.profiles.slice(0, 3).forEach((profile: any, index: number) => {
        console.log(`${index + 1}. ${profile.username} (${profile.name}) - フォロワー: ${profile.followers}`);
      });
    }
    
  } catch (error) {
    console.error('APIテストエラー:', error);
  }
}

testAPI();