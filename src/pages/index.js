import React from 'react'
import { graphql } from 'gatsby';
import Layout from '../components/layout'
import Bio from '../components/bio/bio';
import CardGrid from '../components/card/card-grid';


const IndexPage = ({data}) => {
  const {edges: posts} = data.allMarkdownRemark;
  
  return(
  <Layout>
    <div>
      <Bio></Bio>
      <h1 class="low-key">Work</h1>
      <CardGrid posts={posts}></CardGrid>
    </div>
  </Layout>
  )
}

export const query = graphql`
  query IndexQuery {
    allMarkdownRemark
    (
      sort:{ fields: [frontmatter___index] }
    )
    {
      totalCount
      edges {
        node {
          id
          frontmatter {
            title
            date(formatString: "MMMM DD, YYYY")
            path
            skillset
            synopsis
            magikarp
          }
        }
      }
    }
  }
`;


export default IndexPage
